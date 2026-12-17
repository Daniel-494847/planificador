"""API opcional del Generador de PDC.

La aplicación principal funciona sin este backend: toda la generación,
clasificación e importación ocurre en el navegador. Este servidor se conserva
solo como API de apoyo para quien quiera integrar los endpoints desde otro
sistema. No usa PyTorch ni modelos falsos.

Ejecutar:
    python backend/app.py
    -> http://127.0.0.1:5001/
"""
from __future__ import annotations

import json
import re
import os
import random
import secrets
import sqlite3
import unicodedata
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from functools import wraps
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

BASE_DIR = Path(__file__).resolve().parent.parent

app = Flask(__name__, static_folder=str(BASE_DIR), static_url_path="")

ORIGINES_CORS = [
    origen.strip()
    for origen in (
        os.environ.get(
            "PDC_CORS_ORIGINS",
            "http://localhost:4200,http://127.0.0.1:4200,"
            "http://localhost:5000,http://127.0.0.1:5000,"
            "http://localhost:5001,http://127.0.0.1:5001,"
            "https://daniel-494847.github.io",
        )
    ).split(",")
    if origen.strip()
]
CORS(app, supports_credentials=True, origins=ORIGINES_CORS)

DB_PATH = Path(os.environ.get("PDC_DB_PATH", str(BASE_DIR / "backend" / "pdc.db")))
COOKIE_SESION = "pdc_session"
DIAS_SESION = 30
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024


@contextmanager
def conexion_db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conexion = sqlite3.connect(DB_PATH)
    conexion.row_factory = sqlite3.Row
    conexion.execute("PRAGMA foreign_keys = ON")
    try:
        yield conexion
        conexion.commit()
    except Exception:
        conexion.rollback()
        raise
    finally:
        conexion.close()


def iniciar_base_datos():
    with conexion_db() as conexion:
        conexion.executescript("""
            CREATE TABLE IF NOT EXISTS usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                google_sub TEXT UNIQUE,
                firebase_uid TEXT UNIQUE,
                creado_en TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sesiones (
                token TEXT PRIMARY KEY,
                usuario_id INTEGER NOT NULL,
                expira_en TEXT NOT NULL,
                creado_en TEXT NOT NULL,
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS estados_usuario (
                usuario_id INTEGER PRIMARY KEY,
                estado TEXT NOT NULL,
                actualizado_en TEXT NOT NULL,
                FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
            );
        """)
        columnas = {
            fila["name"]
            for fila in conexion.execute("PRAGMA table_info(usuarios)").fetchall()
        }
        if "google_sub" not in columnas:
            conexion.execute("ALTER TABLE usuarios ADD COLUMN google_sub TEXT UNIQUE")
        if "firebase_uid" not in columnas:
            conexion.execute("ALTER TABLE usuarios ADD COLUMN firebase_uid TEXT UNIQUE")
        if "rol" not in columnas:
            conexion.execute(
                "ALTER TABLE usuarios ADD COLUMN rol TEXT NOT NULL DEFAULT 'docente'"
            )
        if "activo" not in columnas:
            conexion.execute(
                "ALTER TABLE usuarios ADD COLUMN activo INTEGER NOT NULL DEFAULT 1"
            )


iniciar_base_datos()


def normalizar_rol(rol: str) -> str:
    r = str(rol or "").strip().lower()
    if r in {"admin", "administrador"}:
        return "administrador"
    return "docente"

def asegurar_admin():
    """Crea (o promueve) la cuenta de administrador al iniciar el servidor.

    Se configura con PDC_ADMIN_EMAIL y PDC_ADMIN_PASSWORD. Si no se
    definieron, se usa la cuenta por defecto documentada en el README.
    """
    email = os.environ.get("PDC_ADMIN_EMAIL", "admin@pdc.local").strip().lower()
    password = os.environ.get("PDC_ADMIN_PASSWORD", "admin1234")
    nombre = (os.environ.get("PDC_ADMIN_NOMBRE", "") or "Administrador").strip()[:80]
    ahora = datetime.now(timezone.utc).isoformat()

    with conexion_db() as conexion:
        fila = conexion.execute(
            "SELECT id FROM usuarios WHERE email = ?", (email,)
        ).fetchone()
        if fila:
            conexion.execute(
                "UPDATE usuarios SET rol = 'administrador', activo = 1 WHERE id = ?", (fila["id"],)
            )
        else:
            conexion.execute(
                "INSERT INTO usuarios (nombre, email, password_hash, rol, creado_en) "
                "VALUES (?, ?, ?, 'admin', ?)",
                (nombre, email, generate_password_hash(password), ahora),
            )

    if password == "admin1234":
        app.logger.warning(
            "Administrador creado con la contraseña por defecto. "
            "Cambia PDC_ADMIN_PASSWORD o la contraseña desde el panel de administración."
        )
    return email


asegurar_admin()


def usuario_actual():
    token = request.cookies.get(COOKIE_SESION)
    if not token:
        return None
    ahora = datetime.now(timezone.utc).isoformat()
    with conexion_db() as conexion:
        fila = conexion.execute("""
            SELECT usuarios.id, usuarios.nombre, usuarios.email, usuarios.rol, usuarios.activo
            FROM sesiones
            JOIN usuarios ON usuarios.id = sesiones.usuario_id
            WHERE sesiones.token = ? AND sesiones.expira_en > ?
        """, (token, ahora)).fetchone()
    if not fila:
        return None
    if not fila["activo"]:
        return None
    return {
        "id": fila["id"],
        "nombre": fila["nombre"],
        "email": fila["email"],
        "rol": normalizar_rol(fila["rol"]),
    }


def requiere_usuario(funcion):
    @wraps(funcion)
    def con_usuario(*args, **kwargs):
        usuario = usuario_actual()
        if not usuario:
            return jsonify({"error": "Debes iniciar sesión."}), 401
        return funcion(usuario, *args, **kwargs)
    return con_usuario


def requiere_admin(funcion):
    @wraps(funcion)
    def con_admin(*args, **kwargs):
        usuario = usuario_actual()
        if not usuario:
            return jsonify({"error": "Debes iniciar sesión."}), 401
        if normalizar_rol(usuario.get("rol")) != "administrador":
            return jsonify({"error": "Se requiere una cuenta de administrador."}), 403
        return funcion(usuario, *args, **kwargs)
    return con_admin


def respuesta_con_sesion(usuario):
    token = secrets.token_urlsafe(32)
    ahora = datetime.now(timezone.utc)
    expira = ahora + timedelta(days=DIAS_SESION)
    with conexion_db() as conexion:
        fila = conexion.execute(
            "SELECT rol, activo FROM usuarios WHERE id = ?", (usuario["id"],)
        ).fetchone()
        conexion.execute(
            "INSERT INTO sesiones (token, usuario_id, expira_en, creado_en) VALUES (?, ?, ?, ?)",
            (token, usuario["id"], expira.isoformat(), ahora.isoformat()),
        )
    # El rol/estado siempre se toma de la base de datos.
    if not fila or not fila["activo"]:
        return jsonify({"usuario": None})
    usuario = {**usuario, "rol": normalizar_rol(fila["rol"])}
    respuesta = jsonify({"usuario": usuario})
    respuesta.set_cookie(
        COOKIE_SESION,
        token,
        max_age=DIAS_SESION * 24 * 60 * 60,
        httponly=True,
        secure=os.environ.get("PDC_COOKIE_SECURE", "").lower() in {"1", "true", "yes"},
        samesite="Lax",
    )
    return respuesta




def firebase_verificar(credential: str) -> dict:
    api_key = os.environ.get(
        "FIREBASE_API_KEY",
        "AIzaSyA0azuQPcbMEhaEmdUvBYwKg4DGsrueDl8",
    ).strip()
    url = "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + quote(api_key, safe="")
    peticion = Request(
        url,
        data=json.dumps({"idToken": credential}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urlopen(peticion, timeout=15) as respuesta:
            datos = json.loads(respuesta.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError) as error:
        raise RuntimeError("No se pudo verificar la cuenta de Firebase.") from error
    usuarios = datos.get("users") or []
    if not usuarios:
        raise RuntimeError("El token de Firebase no es válido.")
    usuario = usuarios[0]
    proveedores = {str(p.get("providerId", "")) for p in (usuario.get("providerUserInfo") or []) if isinstance(p, dict)}
    verificado = str(usuario.get("emailVerified", "")).lower() in {"true", "1"}
    solo_password = bool(proveedores) and proveedores.issubset({"password"})
    if not verificado and not solo_password:
        raise RuntimeError("El correo de Firebase no está verificado.")
    if not usuario.get("localId") or not usuario.get("email"):
        raise RuntimeError("Firebase no devolvió los datos de la cuenta.")
    return usuario

def crear_sesion(usuario_id: int) -> str:
    token = secrets.token_urlsafe(32)
    ahora = datetime.now(timezone.utc)
    expira = ahora + timedelta(days=DIAS_SESION)
    with conexion_db() as conexion:
        conexion.execute(
            "INSERT INTO sesiones (token, usuario_id, expira_en, creado_en) VALUES (?, ?, ?, ?)",
            (token, usuario_id, expira.isoformat(), ahora.isoformat()),
        )
    return token

def obtener_usuario_actual():
    token = request.cookies.get(COOKIE_SESION)
    if not token:
        return None
    with conexion_db() as conexion:
        fila = conexion.execute(
            """
            SELECT usuarios.id, usuarios.nombre, usuarios.email, usuarios.rol, usuarios.activo
            FROM sesiones
            JOIN usuarios ON usuarios.id = sesiones.usuario_id
            WHERE sesiones.token = ? AND sesiones.expira_en > ?
            """,
            (token, datetime.now(timezone.utc).isoformat()),
        ).fetchone()
    if not fila or not fila["activo"]:
        return None
    return {
        "id": fila["id"],
        "nombre": fila["nombre"],
        "email": fila["email"],
        "rol": normalizar_rol(fila["rol"]),
        "activo": bool(fila["activo"]),
    }

def requiere_usuario(funcion):
    @wraps(funcion)
    def envoltura(*args, **kwargs):
        usuario = obtener_usuario_actual()
        if not usuario:
            return jsonify({"error": "Debes iniciar sesión."}), 401
        return funcion(usuario, *args, **kwargs)
    return envoltura

def _usuario_publico(fila):
    d = {"id": fila["id"], "nombre": fila["nombre"], "email": fila["email"], "rol": normalizar_rol(fila["rol"])}
    try:
        d["activo"] = bool(fila["activo"])
    except Exception:
        d["activo"] = True
    return d

@app.get("/auth/config")
def configuracion_auth():
    return jsonify({
        "firebase": {
            "apiKey": os.environ.get("FIREBASE_API_KEY", "AIzaSyA0azuQPcbMEhaEmdUvBYwKg4DGsrueDl8"),
            "authDomain": os.environ.get("FIREBASE_AUTH_DOMAIN", "planificador-6896b.firebaseapp.com"),
            "projectId": os.environ.get("FIREBASE_PROJECT_ID", "planificador-6896b"),
            "storageBucket": os.environ.get("FIREBASE_STORAGE_BUCKET", "planificador-6896b.firebasestorage.app"),
            "messagingSenderId": os.environ.get("FIREBASE_MESSAGING_SENDER_ID", "851458606021"),
            "appId": os.environ.get("FIREBASE_APP_ID", "1:851458606021:web:cebeb80549e261981d01ac"),
            "measurementId": os.environ.get("FIREBASE_MEASUREMENT_ID", "G-WJG0L341CX"),
        }
    })

def _buscar_usuario_por_email(conexion, email):
    return conexion.execute(
        "SELECT id, nombre, email, password_hash, rol, activo FROM usuarios WHERE email = ?",
        (email.strip().lower(),),
    ).fetchone()

def _crear_sesion_respuesta(usuario_fila):
    token = crear_sesion(usuario_fila["id"])
    resp = jsonify({"usuario": _usuario_publico(usuario_fila)})
    resp.set_cookie(COOKIE_SESION, token, httponly=True, samesite="Lax", max_age=DIAS_SESION*24*3600)
    return resp

@app.post("/auth/register")
def registrar_usuario():
    return jsonify({"error": "El autoregistro está deshabilitado. Solo el administrador puede crear usuarios."}), 403

@app.post("/auth/login")
def iniciar_sesion_login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    with conexion_db() as conexion:
        fila = _buscar_usuario_por_email(conexion, email)
    if not fila or not fila["password_hash"] or not check_password_hash(fila["password_hash"], password):
        return jsonify({"error": "Correo o contraseña incorrectos."}), 401
    if not fila["activo"]:
        return jsonify({"error": "Tu cuenta está deshabilitada. Contacta al administrador."}), 403
    return _crear_sesion_respuesta(fila)

@app.post("/auth/firebase")
def iniciar_sesion_firebase():
    data = request.get_json(silent=True) or {}
    credential = str(data.get("credential", "")).strip()
    if not credential:
        return jsonify({"error": "Falta el token de Firebase."}), 400
    try:
        datos = firebase_verificar(credential)
    except RuntimeError as error:
        return jsonify({"error": str(error)}), 401
    email = str(datos["email"]).strip().lower()
    firebase_uid = str(datos["localId"])
    nombre = str(data.get("nombre") or datos.get("displayName") or email.split("@", 1)[0]).strip()[:80]
    ahora = datetime.now(timezone.utc).isoformat()
    with conexion_db() as conexion:
        fila = conexion.execute(
            "SELECT id, nombre, email, rol, activo FROM usuarios WHERE firebase_uid = ? OR email = ?",
            (firebase_uid, email),
        ).fetchone()
        if fila:
            if not fila["activo"]:
                return jsonify({"error": "Tu cuenta está deshabilitada. Contacta al administrador."}), 403
            conexion.execute("UPDATE usuarios SET firebase_uid = ? WHERE id = ?", (firebase_uid, fila["id"]))
            fila = conexion.execute("SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?", (fila["id"],)).fetchone()
        else:
            return jsonify({"error": "Tu cuenta no existe. Pide al administrador que la cree."}), 403
    return _crear_sesion_respuesta(fila)

@app.get("/auth/me")
def auth_me():
    usuario = obtener_usuario_actual()
    if not usuario:
        return jsonify({"usuario": None})
    return jsonify({"usuario": usuario})

@app.post("/auth/logout")
def logout():
    resp = jsonify({"ok": True})
    token = request.cookies.get(COOKIE_SESION)
    if token:
        with conexion_db() as conexion:
            conexion.execute("DELETE FROM sesiones WHERE token = ?", (token,))
    resp.delete_cookie(COOKIE_SESION)
    return resp

# ============================================================
# ADMINISTRACIÓN DE CUENTAS (solo rol "admin")
# ============================================================
def datos_usuario_admin(fila):
    return {
        "id": fila["id"],
        "nombre": fila["nombre"],
        "email": fila["email"],
        "rol": normalizar_rol(fila["rol"]),
        "activo": bool(fila["activo"]),
        "creado_en": fila["creado_en"],
    }


def validar_credenciales(data, password_requerido=True):
    nombre = str(data.get("nombre", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    rol = normalizar_rol(data.get("rol", "docente"))

    if len(nombre) < 2 or len(nombre) > 80:
        return None, "El nombre debe tener entre 2 y 80 caracteres."
    if "@" not in email or len(email) > 254:
        return None, "Ingresa un correo válido."
    if (password_requerido or password) and not (8 <= len(password) <= 128):
        return None, "La contraseña debe tener entre 8 y 128 caracteres."
    return {"nombre": nombre, "email": email, "password": password, "rol": rol}, None


@app.get("/api/admin/usuarios")
@requiere_admin
def listar_usuarios(admin):
    with conexion_db() as conexion:
        filas = conexion.execute(
                        "SELECT id, nombre, email, rol, activo, creado_en FROM usuarios ORDER BY creado_en, id" 
        ).fetchall()
    return jsonify({"usuarios": [datos_usuario_admin(fila) for fila in filas]})


@app.post("/api/admin/usuarios")
@requiere_admin
def crear_usuario_admin(admin):
    datos, error = validar_credenciales(request.get_json(silent=True) or {})
    if error:
        return jsonify({"error": error}), 400

    ahora = datetime.now(timezone.utc).isoformat()
    try:
        with conexion_db() as conexion:
            cursor = conexion.execute(
                "INSERT INTO usuarios (nombre, email, password_hash, rol, activo, creado_en) "
                "VALUES (?, ?, ?, ?, 1, ?)",
                (
                    datos["nombre"],
                    datos["email"],
                    generate_password_hash(datos["password"]),
                    datos["rol"],
                    ahora,
                ),
            )
            usuario = {
                "id": cursor.lastrowid,
                "nombre": datos["nombre"],
                "email": datos["email"],
                "rol": datos["rol"],
                "activo": True,
                "creado_en": ahora,
            }
    except sqlite3.IntegrityError:
        return jsonify({"error": "Ya existe una cuenta con ese correo."}), 409

    return jsonify({"usuario": usuario}), 201


@app.put("/api/admin/usuarios/<int:id_usuario>")
@requiere_admin
def editar_usuario_admin(admin, id_usuario):
    data = request.get_json(silent=True) or {}

    with conexion_db() as conexion:
        fila = conexion.execute(
            "SELECT id, nombre, email, rol, activo, creado_en FROM usuarios WHERE id = ?",
            (id_usuario,),
        ).fetchone()
        if not fila:
            return jsonify({"error": "La cuenta no existe."}), 404

        nombre = str(data.get("nombre", fila["nombre"])).strip()
        if len(nombre) < 2 or len(nombre) > 80:
            return jsonify({"error": "El nombre debe tener entre 2 y 80 caracteres."}), 400

        password = str(data.get("password", "") or "")
        if password and not (8 <= len(password) <= 128):
            return jsonify({"error": "La contraseña debe tener entre 8 y 128 caracteres."}), 400

        rol = normalizar_rol(data.get("rol", fila["rol"] or "docente"))
        activo = fila["activo"] if data.get("activo") is None else (1 if data.get("activo") else 0)
        if id_usuario == admin["id"] and rol != "administrador":
            return jsonify({"error": "No puedes quitar tu propio rol de administrador."}), 400
        if id_usuario == admin["id"] and not activo:
            return jsonify({"error": "No puedes deshabilitar tu propia cuenta."}), 400

        conexion.execute(
            "UPDATE usuarios SET nombre = ?, rol = ?, activo = ? WHERE id = ?",
            (nombre, rol, activo, id_usuario),
        )
        if password:
            conexion.execute(
                "UPDATE usuarios SET password_hash = ? WHERE id = ?",
                (generate_password_hash(password), id_usuario),
            )

    return jsonify({
        "usuario": {
            "id": id_usuario,
            "nombre": nombre,
            "email": fila["email"],
            "rol": rol,
            "activo": bool(activo),
            "creado_en": fila["creado_en"],
        }
    })


@app.delete("/api/admin/usuarios/<int:id_usuario>")
@requiere_admin
def eliminar_usuario_admin(admin, id_usuario):
    if id_usuario == admin["id"]:
        return jsonify({"error": "No puedes eliminar tu propia cuenta."}), 400

    with conexion_db() as conexion:
        fila = conexion.execute(
            "SELECT id FROM usuarios WHERE id = ?", (id_usuario,)
        ).fetchone()
        if not fila:
            return jsonify({"error": "La cuenta no existe."}), 404
        conexion.execute("DELETE FROM usuarios WHERE id = ?", (id_usuario,))

    return jsonify({"ok": True})


@app.get("/areas")
def areas():
    return jsonify({"areas": list(AREAS_KEYWORDS.keys())})


@app.post("/clasificar-area")
def clasificar_area():
    data = request.get_json(silent=True) or {}
    texto = normalizar(data.get("texto", ""))
    scores = {
        area: sum(1 for kw in keywords if normalizar(kw) in texto)
        for area, keywords in AREAS_KEYWORDS.items()
    }
    mejor = max(scores, key=scores.get)
    mejor_score = scores[mejor]
    if mejor_score <= 0:
        return jsonify({"area": "Sin clasificar", "confianza": 0, "detalle": scores})
    confianza = round(mejor_score / (mejor_score + 2.2), 2)
    return jsonify({"area": mejor, "confianza": confianza, "detalle": scores})


@app.post("/generar-actividad")
def generar_actividad():
    data = request.get_json(silent=True) or {}
    tipo = data.get("tipo", "practica")
    area = data.get("area", "General")
    lista = ACTIVIDADES_POR_TIPO.get(tipo, ACTIVIDADES_POR_TIPO["practica"])
    sugerencias = random.sample(lista, min(3, len(lista)))
    return jsonify({
        "tipo": tipo,
        "area": area,
        "actividades": sugerencias,
        "actividad_sugerida": sugerencias[0] if sugerencias else "",
        "tiempo_estimado": random.randint(20, 45),
    })


@app.post("/validar-coherencia")
def validar_coherencia():
    data = request.get_json(silent=True) or {}
    objetivo = normalizar(data.get("objetivo", ""))
    metodologia = normalizar(data.get("metodologia", ""))
    evaluacion = normalizar(data.get("evaluacion", ""))

    problemas = []
    if "resolver" in objetivo and "leer" in metodologia and "resolver" not in metodologia:
        problemas.append({
            "campo": "Metodología",
            "mensaje": "El objetivo menciona resolver problemas, pero la metodología solo incluye lectura. Agrega ejercicios prácticos.",
        })
    if ("crear" in objetivo or "producir" in objetivo):
        if "examen" in evaluacion and "proyecto" not in evaluacion and "producto" not in evaluacion:
            problemas.append({
                "campo": "Evaluación",
                "mensaje": "El objetivo busca crear o producir; considera evaluar el producto creado y no solo un examen.",
            })

    return jsonify({
        "coherente": len(problemas) == 0,
        "problemas": problemas,
        "sugerencia": "Revisa que objetivo, metodología y evaluación estén alineados."
        if problemas else "¡Tu PDC está bien estructurado!",
    })


if __name__ == "__main__":
    print("=" * 56)
    print("  API opcional del Generador de PDC (sin PyTorch)")
    print("  URL: http://127.0.0.1:5001/")
    print("  La app principal funciona sin este servidor.")
    print("=" * 56)
    port = int(os.environ.get("PORT", "5001"))
    app.run(host="0.0.0.0", port=port, debug=False)

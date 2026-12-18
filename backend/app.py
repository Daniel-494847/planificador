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
        conexion.execute("UPDATE usuarios SET password_hash = ''")


iniciar_base_datos()


def normalizar_rol(rol: str) -> str:
    r = str(rol or "").strip().lower()
    if r in {"admin", "administrador"}:
        return "administrador"
    return "docente"

def asegurar_admin():
    """Crea (o promueve) perfiles administradores configurados."""
    admins = [
        {
            "email": os.environ.get("PDC_ADMIN_EMAIL", "admin@pdc.local").strip().lower(),
            "firebase_uid": None,
        },
        {
            "email": "pcdoctorbermejo@gmail.com",
            "firebase_uid": "i5PHX9sRgjcOvwzoVzRjwI0d5SH3",
        },
    ]
    nombre = (os.environ.get("PDC_ADMIN_NOMBRE", "") or "Administrador").strip()[:80]
    ahora = datetime.now(timezone.utc).isoformat()

    with conexion_db() as conexion:
        for admin in admins:
            email = (admin.get("email") or "").strip().lower()
            firebase_uid = admin.get("firebase_uid")
            if not email:
                continue
            fila = conexion.execute(
                "SELECT id FROM usuarios WHERE email = ?", (email,)
            ).fetchone()
            if fila:
                if firebase_uid:
                    conexion.execute(
                        "UPDATE usuarios SET rol = 'administrador', activo = 1, firebase_uid = ? WHERE id = ?",
                        (firebase_uid, fila["id"]),
                    )
                else:
                    conexion.execute(
                        "UPDATE usuarios SET rol = 'administrador', activo = 1 WHERE id = ?",
                        (fila["id"],),
                    )
            else:
                conexion.execute(
                    "INSERT INTO usuarios (nombre, email, password_hash, rol, firebase_uid, creado_en) "
                    "VALUES (?, ?, ?, 'administrador', ?, ?)",
                    (nombre, email, "", firebase_uid, ahora),
                )
    return admins[0]["email"]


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




class FirebaseAuthError(RuntimeError):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


def _firebase_api_key() -> str:
    return os.environ.get(
        "FIREBASE_API_KEY",
        "AIzaSyA0azuQPcbMEhaEmdUvBYwKg4DGsrueDl8",
    ).strip()


def _firebase_request(action: str, datos: dict) -> dict:
    api_key = _firebase_api_key()
    if not api_key:
        raise FirebaseAuthError("CONFIGURATION_ERROR", "Firebase no está configurado en el servidor.")

    url = f"https://identitytoolkit.googleapis.com/v1/{action}?key={quote(api_key, safe='')}"
    peticion = Request(
        url,
        data=json.dumps(datos).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urlopen(peticion, timeout=15) as respuesta:
            resultado = json.loads(respuesta.read().decode("utf-8"))
    except HTTPError as error:
        try:
            cuerpo = json.loads(error.read().decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            cuerpo = {}
        codigo = str((cuerpo.get("error") or {}).get("message", "")).split(":", 1)[0].strip()
        mensajes = {
            "EMAIL_EXISTS": "Ya existe una cuenta de Firebase con ese correo.",
            "INVALID_EMAIL": "Firebase rechazó el correo indicado.",
            "WEAK_PASSWORD": "La contraseña no cumple los requisitos de Firebase.",
            "EMAIL_NOT_FOUND": "No existe una cuenta de Firebase con ese correo.",
            "OPERATION_NOT_ALLOWED": "El acceso con correo y contraseña no está habilitado en Firebase.",
            "INVALID_ID_TOKEN": "La sesión de Firebase no es válida.",
        }
        raise FirebaseAuthError(
            codigo or "FIREBASE_ERROR",
            mensajes.get(codigo, "Firebase rechazó la operación de autenticación."),
        ) from error
    except (URLError, TimeoutError) as error:
        raise FirebaseAuthError(
            "NETWORK_ERROR",
            "No se pudo conectar con Firebase. Inténtalo nuevamente.",
        ) from error
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise FirebaseAuthError(
            "INVALID_RESPONSE",
            "Firebase devolvió una respuesta no válida.",
        ) from error
    if not isinstance(resultado, dict):
        raise FirebaseAuthError("INVALID_RESPONSE", "Firebase devolvió una respuesta no válida.")
    return resultado


def _firebase_http_status(error: FirebaseAuthError) -> int:
    if error.code == "EMAIL_EXISTS":
        return 409
    if error.code == "EMAIL_NOT_FOUND":
        return 404
    if error.code in {"INVALID_EMAIL", "WEAK_PASSWORD"}:
        return 400
    if error.code in {"NETWORK_ERROR", "CONFIGURATION_ERROR"}:
        return 503
    return 502


def firebase_verificar(credential: str) -> dict:
    datos = _firebase_request("accounts:lookup", {"idToken": credential})
    usuarios = datos.get("users") or []
    if not usuarios:
        raise RuntimeError("El token de Firebase no es válido.")
    usuario = usuarios[0]
    verificado = str(usuario.get("emailVerified", "")).lower() in {"true", "1"}
    if not verificado:
        raise RuntimeError("El correo de Firebase no está verificado.")
    if not usuario.get("localId") or not usuario.get("email"):
        raise RuntimeError("Firebase no devolvió los datos de la cuenta.")
    return usuario


def firebase_crear_usuario(email: str, password: str, nombre: str) -> tuple[str, str]:
    datos = _firebase_request(
        "accounts:signUp",
        {
            "email": email,
            "password": password,
            "displayName": nombre,
            "returnSecureToken": True,
        },
    )
    firebase_uid = str(datos.get("localId", ""))
    id_token = str(datos.get("idToken", ""))
    if not firebase_uid or not id_token:
        raise FirebaseAuthError("INVALID_RESPONSE", "Firebase no devolvió los datos de la cuenta.")
    try:
        _firebase_request(
            "accounts:sendOobCode",
            {"requestType": "VERIFY_EMAIL", "idToken": id_token},
        )
    except FirebaseAuthError:
        try:
            _firebase_request("accounts:delete", {"idToken": id_token})
        except FirebaseAuthError:
            app.logger.exception("No se pudo limpiar una cuenta Firebase incompleta.")
        raise
    return firebase_uid, id_token


def firebase_enviar_restablecimiento(email: str) -> None:
    _firebase_request(
        "accounts:sendOobCode",
        {"requestType": "PASSWORD_RESET", "email": email},
    )


@app.post("/auth/password-reset")
def solicitar_restablecimiento_contrasenia():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    if "@" not in email or len(email) > 254:
        return jsonify({"error": "Ingresa un correo válido."}), 400
    try:
        firebase_enviar_restablecimiento(email)
    except FirebaseAuthError as error:
        if error.code == "EMAIL_NOT_FOUND":
            return jsonify({
                "mensaje": "Si existe una cuenta con ese correo, recibirás instrucciones para restablecer la contraseña."
            })
        return jsonify({"error": str(error)}), _firebase_http_status(error)
    return jsonify({
        "mensaje": "Si existe una cuenta con ese correo, recibirás instrucciones para restablecer la contraseña."
    })


def firebase_eliminar_usuario_temporal(id_token: str) -> None:
    try:
        _firebase_request("accounts:delete", {"idToken": id_token})
    except FirebaseAuthError:
        app.logger.exception("No se pudo limpiar una cuenta Firebase creada sin perfil local.")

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
            "apiKey": _firebase_api_key(),
            "authDomain": os.environ.get("FIREBASE_AUTH_DOMAIN", "planificador-6896b.firebaseapp.com"),
            "projectId": os.environ.get("FIREBASE_PROJECT_ID", "planificador-6896b"),
            "storageBucket": os.environ.get("FIREBASE_STORAGE_BUCKET", "planificador-6896b.firebasestorage.app"),
            "messagingSenderId": os.environ.get("FIREBASE_MESSAGING_SENDER_ID", "851458606021"),
            "appId": os.environ.get("FIREBASE_APP_ID", "1:851458606021:web:cebeb80549e261981d01ac"),
            "measurementId": os.environ.get("FIREBASE_MEASUREMENT_ID", "G-WJG0L341CX"),
        }
    })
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
    return jsonify({
        "error": "El acceso con contraseña local está deshabilitado. Inicia sesión con Firebase Authentication."
    }), 410

@app.post("/auth/firebase")
def iniciar_sesion_firebase():
    data = request.get_json(silent=True) or {}
    credential = str(data.get("credential", "")).strip()
    if not credential:
        return jsonify({"error": "Falta el token de Firebase."}), 400
    try:
        datos = firebase_verificar(credential)
    except FirebaseAuthError as error:
        status = 401 if error.code == "INVALID_ID_TOKEN" else 503 if error.code in {
            "NETWORK_ERROR",
            "CONFIGURATION_ERROR",
        } else 502
        return jsonify({"error": str(error)}), status
    except RuntimeError as error:
        return jsonify({"error": str(error)}), 401
    email = str(datos["email"]).strip().lower()
    firebase_uid = str(datos["localId"])
    nombre = str(data.get("nombre") or datos.get("displayName") or email.split("@", 1)[0]).strip()[:80]
    ahora = datetime.now(timezone.utc).isoformat()
    with conexion_db() as conexion:
        por_uid = conexion.execute(
            "SELECT id, nombre, email, rol, activo, firebase_uid FROM usuarios WHERE firebase_uid = ?",
            (firebase_uid,),
        ).fetchone()
        por_email = conexion.execute(
            "SELECT id, nombre, email, rol, activo, firebase_uid FROM usuarios WHERE email = ?",
            (email,),
        ).fetchone()
        if por_uid and por_email and por_uid["id"] != por_email["id"]:
            return jsonify({
                "error": "El correo y la identidad de Firebase están asociados a perfiles distintos. Contacta al administrador."
            }), 409
        fila = por_uid or por_email
        if fila and (
            (fila["firebase_uid"] and fila["firebase_uid"] != firebase_uid)
            or (por_uid and fila["email"].strip().lower() != email)
        ):
            return jsonify({
                "error": "La cuenta de Firebase no coincide con el perfil local. Contacta al administrador."
            }), 409
        if fila:
            if not fila["activo"]:
                return jsonify({"error": "Tu cuenta está deshabilitada. Contacta al administrador."}), 403
            conexion.execute(
                "UPDATE usuarios SET firebase_uid = ?, password_hash = '' WHERE id = ?",
                (firebase_uid, fila["id"]),
            )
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
    datos, error = validar_credenciales(
        request.get_json(silent=True) or {},
        password_requerido=False,
    )
    if error:
        return jsonify({"error": error}), 400

    ahora = datetime.now(timezone.utc).isoformat()
    firebase_usuario = None
    try:
        with conexion_db() as conexion:
            existente = conexion.execute(
                "SELECT id FROM usuarios WHERE email = ?",
                (datos["email"],),
            ).fetchone()
            if existente:
                return jsonify({"error": "Ya existe una cuenta con ese correo."}), 409
            cursor = conexion.execute(
                "INSERT INTO usuarios (nombre, email, password_hash, rol, activo, creado_en) "
                "VALUES (?, ?, '', ?, 1, ?)",
                (
                    datos["nombre"],
                    datos["email"],
                    datos["rol"],
                    ahora,
                ),
            )
            if datos["password"]:
                firebase_usuario = firebase_crear_usuario(
                    datos["email"],
                    datos["password"],
                    datos["nombre"],
                )
                conexion.execute(
                    "UPDATE usuarios SET firebase_uid = ? WHERE id = ?",
                    (firebase_usuario[0], cursor.lastrowid),
                )
            usuario = {
                "id": cursor.lastrowid,
                "nombre": datos["nombre"],
                "email": datos["email"],
                "rol": datos["rol"],
                "activo": True,
                "creado_en": ahora,
            }
    except FirebaseAuthError as error:
        if firebase_usuario:
            firebase_eliminar_usuario_temporal(firebase_usuario[1])
        return jsonify({"error": str(error)}), _firebase_http_status(error)
    except sqlite3.IntegrityError:
        if firebase_usuario:
            firebase_eliminar_usuario_temporal(firebase_usuario[1])
        return jsonify({"error": "Ya existe una cuenta con ese correo."}), 409
    except sqlite3.Error:
        if firebase_usuario:
            firebase_eliminar_usuario_temporal(firebase_usuario[1])
        app.logger.exception("No se pudo guardar el perfil después de crear la cuenta Firebase.")
        return jsonify({"error": "No se pudo guardar el perfil local del usuario."}), 500

    return jsonify({
        "usuario": usuario,
        "firebase": "verificacion_enviada" if firebase_usuario else "perfil_para_cuenta_existente",
    }), 201


@app.put("/api/admin/usuarios/<int:id_usuario>")
@requiere_admin
def editar_usuario_admin(admin, id_usuario):
    data = request.get_json(silent=True) or {}

    with conexion_db() as conexion:
        fila = conexion.execute(
            "SELECT id, nombre, email, rol, activo, creado_en, firebase_uid FROM usuarios WHERE id = ?",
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
        if password and fila["firebase_uid"]:
            return jsonify({
                "error": "Esta cuenta ya está vinculada a Firebase. Usa la opción de restablecimiento por correo."
            }), 409

        rol = normalizar_rol(data.get("rol", fila["rol"] or "docente"))
        activo = fila["activo"] if data.get("activo") is None else (1 if data.get("activo") else 0)
        if id_usuario == admin["id"] and rol != "administrador":
            return jsonify({"error": "No puedes quitar tu propio rol de administrador."}), 400
        if id_usuario == admin["id"] and not activo:
            return jsonify({"error": "No puedes deshabilitar tu propia cuenta."}), 400

        firebase_usuario = None
        if password:
            try:
                firebase_usuario = firebase_crear_usuario(fila["email"], password, nombre)
            except FirebaseAuthError as error:
                return jsonify({"error": str(error)}), _firebase_http_status(error)

        conexion.execute(
            "UPDATE usuarios SET nombre = ?, rol = ?, activo = ? WHERE id = ?",
            (nombre, rol, activo, id_usuario),
        )
        if firebase_usuario:
            conexion.execute(
                "UPDATE usuarios SET firebase_uid = ?, password_hash = '' WHERE id = ?",
                (firebase_usuario[0], id_usuario),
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


@app.post("/api/admin/usuarios/<int:id_usuario>/restablecer-password")
@requiere_admin
def restablecer_password_usuario_admin(admin, id_usuario):
    with conexion_db() as conexion:
        fila = conexion.execute(
            "SELECT email FROM usuarios WHERE id = ?",
            (id_usuario,),
        ).fetchone()
    if not fila:
        return jsonify({"error": "La cuenta no existe."}), 404
    try:
        firebase_enviar_restablecimiento(fila["email"])
    except FirebaseAuthError as error:
        return jsonify({"error": str(error)}), _firebase_http_status(error)
    return jsonify({"ok": True, "mensaje": "Se envió el enlace de restablecimiento por correo."})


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

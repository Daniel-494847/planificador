"""Pruebas básicas de la API opcional (sin PyTorch)."""
import os
import tempfile

_temp = tempfile.TemporaryDirectory()
os.environ["PDC_DB_PATH"] = os.path.join(_temp.name, "prueba.db")
os.environ["PDC_ADMIN_EMAIL"] = "admin@pdc.local"
os.environ["PDC_ADMIN_PASSWORD"] = "clave-admin-prueba"

import app as backend
from app import app

cliente = app.test_client()


def comprobar(condicion, mensaje):
    if not condicion:
        raise AssertionError(mensaje)


def main():
    r = cliente.get("/salud")
    comprobar(r.status_code == 200, "No responde /salud")
    comprobar(r.get_json().get("ok") is True, "/salud no devuelve ok")

    r = cliente.get("/areas")
    comprobar(r.status_code == 200, "No responde /areas")
    comprobar("Matemática" in r.get_json().get("areas", []), "Falta Matemática")

    r = cliente.post("/clasificar-area", json={"texto": "Múltiplos y divisores de números"})
    comprobar(r.get_json().get("area") == "Matemática", "Clasificación incorrecta")

    r = cliente.post("/clasificar-area", json={"texto": "El debate y la argumentación oral"})
    comprobar(r.get_json().get("area") == "Comunicación y Lenguajes", "Clasificación de Lenguaje incorrecta")

    r = cliente.post("/clasificar-area", json={"texto": "La fotosíntesis de las plantas"})
    comprobar(r.get_json().get("area") == "Ciencias Naturales", "Clasificación de Naturales incorrecta")

    r = cliente.post("/generar-actividad", json={"tipo": "practica"})
    comprobar(len(r.get_json().get("actividades", [])) == 3, "No genera 3 actividades")

    r = cliente.post("/validar-coherencia", json={
        "objetivo": "crear un proyecto",
        "metodologia": "leer un texto",
        "evaluacion": "examen escrito",
    })
    comprobar(r.get_json().get("coherente") is False, "No detecta incoherencia")

    r = cliente.post("/auth/register", json={
        "nombre": "Usuario Prueba",
        "email": "prueba@example.com",
        "password": "secreto123",
    })
    comprobar(r.status_code == 201, "No crea la cuenta")
    comprobar(r.get_json().get("usuario", {}).get("email") == "prueba@example.com", "No devuelve el usuario")

    r = cliente.get("/auth/me")
    comprobar(r.status_code == 200, "La sesión no permanece activa")

    backend.google_verificar = lambda credential: {
        "sub": "google-prueba-123",
        "email": "google@example.com",
        "name": "Usuario Google",
        "email_verified": "true",
    }
    r = cliente.post("/auth/google", json={"credential": "token-prueba"})
    comprobar(r.status_code == 200, "No inicia sesión con Google")
    comprobar(r.get_json().get("usuario", {}).get("email") == "google@example.com", "No devuelve la cuenta de Google")

    backend.firebase_verificar = lambda credential: {
        "localId": "firebase-prueba-123",
        "email": "firebase@example.com",
        "displayName": "Usuario Firebase",
        "emailVerified": True,
    }
    r = cliente.post("/auth/firebase", json={"credential": "token-firebase"})
    comprobar(r.status_code == 200, "No inicia sesión con Firebase")
    comprobar(r.get_json().get("usuario", {}).get("email") == "firebase@example.com", "No devuelve la cuenta de Firebase")

    r = cliente.put("/api/estado", json={"estado": {"version": 2, "datos": {"curso": "Quinto B"}}})
    comprobar(r.status_code == 200, "No guarda el estado del usuario")

    r = cliente.get("/api/estado")
    comprobar(r.get_json().get("estado", {}).get("datos", {}).get("curso") == "Quinto B", "No recupera el estado")

    backend.gemini_generar = lambda mensaje, contexto="", instruccion="": "Respuesta Gemini de prueba"
    r = cliente.post("/api/ia/chat", json={"mensaje": "Crea una actividad"})
    comprobar(r.status_code == 200, "No responde el chat de Gemini")
    comprobar(r.get_json().get("respuesta") == "Respuesta Gemini de prueba", "No devuelve la respuesta de Gemini")

    r = cliente.post("/auth/logout")
    comprobar(r.status_code == 200, "No cierra la sesión")
    r = cliente.get("/auth/me")
    comprobar(r.status_code == 401, "La sesión cerrada sigue activa")

    # --- Cuentas de administrador ---
    r = cliente.post("/auth/login", json={
        "email": os.environ["PDC_ADMIN_EMAIL"],
        "password": os.environ["PDC_ADMIN_PASSWORD"],
    })
    comprobar(r.status_code == 200, "No entra el administrador")
    admin = r.get_json().get("usuario", {})
    comprobar(admin.get("rol") == "admin", "El administrador no tiene rol admin")

    r = cliente.get("/api/admin/usuarios")
    comprobar(r.status_code == 200, "El administrador no puede listar usuarios")
    comprobar(len(r.get_json().get("usuarios", [])) >= 1, "La lista de usuarios está vacía")

    r = cliente.post("/api/admin/usuarios", json={
        "nombre": "Profe Nuevo",
        "email": "nuevo@escuela.bo",
        "password": "clave12345",
        "rol": "usuario",
    })
    comprobar(r.status_code == 201, "El administrador no puede crear usuarios")
    id_nuevo = r.get_json().get("usuario", {}).get("id")
    comprobar(bool(id_nuevo), "No devuelve el id de la cuenta creada")

    r = cliente.post("/api/admin/usuarios", json={
        "nombre": "Duplicado",
        "email": "nuevo@escuela.bo",
        "password": "clave12345",
    })
    comprobar(r.status_code == 409, "No detecta el correo duplicado")

    # La cuenta creada entra con las credenciales que asignó el administrador.
    cliente_2 = app.test_client()
    r = cliente_2.post("/auth/login", json={"email": "nuevo@escuela.bo", "password": "clave12345"})
    comprobar(r.status_code == 200, "La cuenta creada no puede iniciar sesión")
    comprobar(r.get_json().get("usuario", {}).get("rol") == "usuario", "La cuenta creada no tiene rol usuario")

    # Un usuario normal no puede entrar a la administración.
    r = cliente_2.get("/api/admin/usuarios")
    comprobar(r.status_code == 403, "Un usuario normal pudo listar cuentas")
    r = cliente_2.post("/api/admin/usuarios", json={
        "nombre": "Intruso", "email": "intruso@escuela.bo", "password": "clave12345",
    })
    comprobar(r.status_code == 403, "Un usuario normal pudo crear cuentas")

    # El administrador cambia la contraseña de esa cuenta.
    r = cliente.put(f"/api/admin/usuarios/{id_nuevo}", json={"password": "otrac12345"})
    comprobar(r.status_code == 200, "No cambió la contraseña")
    r = cliente_2.post("/auth/login", json={"email": "nuevo@escuela.bo", "password": "otrac12345"})
    comprobar(r.status_code == 200, "No entra con la contraseña nueva")

    # El administrador no puede eliminarse a sí mismo.
    r = cliente.delete(f"/api/admin/usuarios/{admin.get('id')}")
    comprobar(r.status_code == 400, "Se pudo eliminar su propia cuenta")

    # Sí puede eliminar la cuenta que creó (y se cierran sus sesiones).
    r = cliente.delete(f"/api/admin/usuarios/{id_nuevo}")
    comprobar(r.status_code == 200, "No elimina la cuenta")
    r = cliente_2.get("/auth/me")
    comprobar(r.status_code == 401, "La sesión de la cuenta eliminada sigue activa")

    print("OK: todas las pruebas del backend pasaron.")


if __name__ == "__main__":
    main()

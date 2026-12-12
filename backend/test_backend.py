"""Pruebas básicas de la API opcional (sin PyTorch)."""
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

    print("OK: todas las pruebas del backend pasaron.")


if __name__ == "__main__":
    main()

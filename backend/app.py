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

import random
import unicodedata
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

BASE_DIR = Path(__file__).resolve().parent.parent

app = Flask(__name__, static_folder=str(BASE_DIR), static_url_path="")
CORS(app)

# ============================================================
# DATOS DE APOYO (nombres alineados con el frontend)
# ============================================================
AREAS_KEYWORDS: dict[str, list[str]] = {
    "Comunicación y Lenguajes": [
        "debate", "entrevista", "texto", "lectura", "escritura", "gramática",
        "ortografía", "cuento", "poesía", "argumentación", "lenguaje", "lengua",
        "verbo", "oración", "puntuación", "acento", "sílaba", "comunicación",
    ],
    "Ciencias Sociales": [
        "bolivia", "historia", "cultura", "mapa", "colonia", "revolución",
        "independencia", "pueblo", "sociedad", "geografía", "territorio",
        "derechos", "democracia", "constitución", "litoral",
    ],
    "Artes Plásticas y Visuales": [
        "dibujo", "pintura", "color", "línea", "forma", "escultura", "arte",
        "creatividad", "maqueta", "composición", "mural", "diseño",
    ],
    "Ciencias Naturales": [
        "planta", "animal", "cuerpo humano", "agua", "tierra", "espacio",
        "experimento", "naturaleza", "biología", "ecosistema", "biodiversidad",
        "fotosíntesis", "suelo", "clima", "célula", "energía", "reciclaje",
    ],
    "Matemática": [
        "número", "suma", "resta", "multiplicación", "división", "fracción",
        "geometría", "problema", "cálculo", "múltiplo", "divisor", "primo",
        "perímetro", "área", "ángulo", "proporción", "ecuación", "porcentaje",
    ],
    "Técnica Tecnológica": [
        "tecnología", "técnica", "robótica", "robot", "electrónica", "circuito",
        "energía", "pila", "batería", "excel", "programación", "software",
        "hardware", "digital", "internet", "computadora",
    ],
    "Educación Física y Deportes": [
        "deporte", "movimiento", "salud", "juego", "ejercicio", "correr",
        "saltar", "actividad física", "atletismo", "calentamiento", "resistencia",
        "flexibilidad", "coordinación", "higiene", "nutrición", "hidratación",
    ],
    "Educación Musical": [
        "música", "melodía", "ritmo", "armonía", "canto", "vocal", "himno",
        "instrumento", "compás", "coro", "danza", "partitura", "escala",
    ],
    "Valores, Espiritualidades y Religiones": [
        "valores", "justicia", "diversidad", "religión", "espiritualidad",
        "dualidad", "paridad", "bienestar", "interculturalidad", "respeto",
        "solidaridad", "convivencia", "paz", "ética", "empatía",
    ],
}

ACTIVIDADES_POR_TIPO = {
    "practica": [
        "Resolver ejercicios prácticos en el cuaderno",
        "Realizar un experimento sencillo con materiales del aula",
        "Participar en un debate guiado sobre el tema",
        "Resolver un problema de la vida real en grupos",
        "Manipular materiales concretos para aprender el concepto",
        "Aplicar el concepto en una situación cotidiana",
    ],
    "teoria": [
        "Explicar conceptos clave con ejemplos del entorno",
        "Leer un texto informativo y resumir las ideas principales",
        "Ver un video educativo y tomar notas estructuradas",
        "Elaborar un esquema o mapa resumen del tema",
        "Realizar una lectura guiada con preguntas de comprensión",
    ],
    "produccion": [
        "Crear un mapa conceptual del tema estudiado",
        "Redactar un texto corto sobre el contenido",
        "Diseñar un afiche informativo para el aula",
        "Elaborar una maqueta o modelo tridimensional",
        "Construir un portafolio de evidencias de aprendizaje",
    ],
    "valoracion": [
        "Responder un cuestionario de opción múltiple",
        "Realizar una autoevaluación con rúbrica",
        "Participar en una retroalimentación entre pares",
        "Presentar un proyecto final ante el grupo",
        "Entregar un diario de aprendizaje semanal",
    ],
}


def normalizar(texto: str) -> str:
    texto = unicodedata.normalize("NFD", str(texto or "").lower())
    return "".join(c for c in texto if unicodedata.category(c) != "Mn")


# ============================================================
# RUTAS
# ============================================================
@app.get("/")
def inicio():
    return send_from_directory(str(BASE_DIR), "index.html")


@app.get("/salud")
def salud():
    return jsonify({"ok": True, "servicio": "Generador de PDC", "version": 2})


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
    app.run(host="127.0.0.1", port=5001, debug=False)

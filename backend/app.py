"""API opcional del Generador de PDC.

La aplicación principal funciona sin este backend.
"""
from __future__ import annotations

import os
from pathlib import Path

from flask import Flask, jsonify
from flask_cors import CORS

BASE_DIR = Path(__file__).resolve().parent.parent

app = Flask(__name__, static_folder=str(BASE_DIR), static_url_path="")

ORIGENES_CORS = [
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
CORS(app, origins=ORIGENES_CORS)


@app.get("/api/health")
def health():
    return jsonify({"ok": True})


if __name__ == "__main__":
    print("=" * 56)
    print("  API opcional del Generador de PDC")
    print("  URL: http://127.0.0.1:5001/")
    print("=" * 56)
    port = int(os.environ.get("PORT", "5001"))
    app.run(host="0.0.0.0", port=port, debug=False)

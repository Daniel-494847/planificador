#!/usr/bin/env python3
"""Servidor estático mínimo para el Generador de PDC.

No necesita Flask ni PyTorch. Sirve los archivos del proyecto y fuerza los
tipos MIME correctos para módulos JavaScript, manifiesto PWA y service worker.
"""
from __future__ import annotations

import http.server
import socketserver
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
PUERTO = int(sys.argv[1]) if len(sys.argv) > 1 else 5000


class ManejadorPDC(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".jpeg": "image/jpeg",
        ".jpg": "image/jpeg",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".pdf": "application/pdf",
        ".csv": "text/csv; charset=utf-8",
        ".txt": "text/plain; charset=utf-8",
        ".md": "text/plain; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(RAIZ), **kwargs)

    def end_headers(self):
        self.send_header("Service-Worker-Allowed", "/")
        if self.path.endswith((".html", ".js", ".css", ".webmanifest")):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, formato, *args):
        print("[PDC] " + formato % args)


class Servidor(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    try:
        with Servidor(("", PUERTO), ManejadorPDC) as httpd:
            print("=" * 56)
            print(f"  Generador de PDC en http://localhost:{PUERTO}/")
            print("  Cierra esta ventana o pulsa Ctrl+C para parar.")
            print("=" * 56)
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
    except OSError as error:
        print(f"No se pudo iniciar el servidor en el puerto {PUERTO}: {error}")
        print("Cierra otra aplicación que use ese puerto o ejecuta:")
        print(f"  python servidor.py {PUERTO + 1}")
        sys.exit(1)


if __name__ == "__main__":
    main()

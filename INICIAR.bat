@echo off
title Generador PDC - Servidor local
color 0A

cd /d "%~dp0"

set "PY="
where py >nul 2>nul
if not errorlevel 1 (
    py -3 --version >nul 2>nul
    if not errorlevel 1 set "PY=py -3"
)
if not defined PY (
    where python >nul 2>nul
    if not errorlevel 1 (
        python --version >nul 2>nul
        if not errorlevel 1 set "PY=python"
    )
)

if not defined PY (
    echo.
    echo No se encontro Python instalado.
    echo Instala Python 3 desde https://www.python.org/downloads/
    echo y marca la opcion "Add Python to PATH".
    echo.
    pause
    exit /b 1
)

echo ========================================
echo  INICIANDO GENERADOR DE PDC
echo ========================================
echo.
echo Servidor local: http://localhost:5000/
echo Para detenerlo usa DETENER.bat o cierra la ventana del servidor.
echo.

start "Servidor PDC" %PY% servidor.py 5000
timeout /t 2 /nobreak >nul
start "" "http://localhost:5000/"
exit /b 0

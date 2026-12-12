@echo off
title Detener servidor PDC
setlocal

set "PUERTO=5000"
set "ENCONTRADO="

for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%PUERTO% .*LISTENING"') do (
    set "ENCONTRADO=1"
    taskkill /F /PID %%p >nul 2>nul
)

if defined ENCONTRADO (
    echo Servidor del puerto %PUERTO% detenido.
) else (
    echo No se encontro un servidor escuchando en el puerto %PUERTO%.
)
echo.
pause

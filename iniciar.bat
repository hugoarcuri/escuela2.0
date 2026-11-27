@echo off
echo Iniciando Gestion de Calificaciones...
echo.

cd /d "%~dp0frontend"
start "Frontend" cmd /c "npx vite --host 0.0.0.0 & pause"

echo.
echo Servidor iniciado:
echo   Frontend: http://localhost:5173
echo.
echo Abriendo navegador...
timeout /t 3 /nobreak >nul
start http://localhost:5173

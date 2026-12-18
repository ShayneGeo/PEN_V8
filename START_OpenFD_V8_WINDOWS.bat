@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22 or newer first: https://nodejs.org & pause & exit /b 1)
start "OpenFD V8" "http://127.0.0.1:8000/?penProxy=1"
node tools\local_server.mjs
pause

@echo off
setlocal
title CivicConnect 2.0 - Full Stack Launcher

cd /d "%~dp0"
echo ========================================================================
echo   CivicConnect 2.0 - Starting AI Microservice + React Frontend
echo ========================================================================

if not exist "ai-service\start-ai.bat" (
    echo [ERROR] Missing ai-service\start-ai.bat
    pause
    exit /b 1
)

if not exist "client\package.json" (
    echo [ERROR] Missing client\package.json
    pause
    exit /b 1
)

echo [1/2] Launching AI Vision Service (FastAPI + CLIP ViT-B/32) on Port 8000...
start "CivicConnect AI Service (Port 8000)" /D "%~dp0ai-service" cmd /k call start-ai.bat

echo [2/2] Launching React + Vite Frontend on Port 5173...
start "CivicConnect Frontend (Port 5173)" /D "%~dp0client" cmd /k npm run dev

echo.
echo Both services are starting in separate terminal windows:
echo   - AI Backend : http://127.0.0.1:8000/health
echo   - Frontend   : http://localhost:5173
echo.
endlocal

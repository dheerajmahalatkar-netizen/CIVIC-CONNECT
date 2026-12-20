@echo off
setlocal enabledelayedexpansion
title CivicConnect 2.0 - AI Vision Microservice (Port 8000)

cd /d "%~dp0"
echo ========================================================================
echo   CivicConnect 2.0 - CLIP ViT-B/32 AI Microservice Launcher
echo ========================================================================
echo Working directory: %CD%

set "PYTHON_EXE="
if exist "%CD%\.venv311\Scripts\python.exe" (
    set "PYTHON_EXE=%CD%\.venv311\Scripts\python.exe"
    if exist "%CD%\.venv311\Scripts\activate.bat" call "%CD%\.venv311\Scripts\activate.bat"
) else if exist "%CD%\.venv\Scripts\python.exe" (
    set "PYTHON_EXE=%CD%\.venv\Scripts\python.exe"
    if exist "%CD%\.venv\Scripts\activate.bat" call "%CD%\.venv\Scripts\activate.bat"
) else (
    where python >nul 2>&1
    if not errorlevel 1 (
        set "PYTHON_EXE=python"
    )
)

if not defined PYTHON_EXE (
    echo [ERROR] No Python runtime found!
    echo Please create an isolated Python 3.11 environment using:
    echo   uv venv .venv311 --python 3.11
    echo   uv pip install --python .venv311\Scripts\python.exe -r requirements.txt
    echo.
    pause
    exit /b 1
)

echo [1/3] Checking Python runtime (%PYTHON_EXE%)...
"%PYTHON_EXE%" --version
if errorlevel 1 (
    echo [ERROR] Python executable failed to respond.
    pause
    exit /b 1
)

echo [2/3] Verifying FastAPI, Uvicorn, PyTorch, TorchVision, Transformers, Pillow, NumPy...
"%PYTHON_EXE%" -c "import fastapi, uvicorn, multipart, PIL, numpy, torch, torchvision, transformers; print('[OK] Dependencies verified:', 'torch='+torch.__version__, 'transformers='+transformers.__version__, 'fastapi='+fastapi.__version__)"
if errorlevel 1 (
    echo.
    echo [ERROR] One or more required AI dependencies failed to import!
    echo Install dependencies using:
    echo   "%PYTHON_EXE%" -m pip install -r requirements.txt
    echo.
    pause
    exit /b 1
)

echo [3/3] Starting FastAPI AI Service on http://127.0.0.1:8000 (bound 0.0.0.0:8000) ...
echo       Health endpoint  : http://127.0.0.1:8000/health
echo       Classify endpoint: http://127.0.0.1:8000/classify
echo       Predict endpoint : http://127.0.0.1:8000/predict
echo       Chat endpoint    : http://127.0.0.1:8000/chat
echo.

"%PYTHON_EXE%" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --log-level info
if errorlevel 1 (
    echo.
    echo [ERROR] Uvicorn exited unexpectedly with error code %ERRORLEVEL%.
    pause
    exit /b %ERRORLEVEL%
)

endlocal

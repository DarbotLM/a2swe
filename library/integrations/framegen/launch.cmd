@echo off
setlocal

cd /d "%~dp0"

set "VENV_PY=..\..\..\.a2swe\speech315\python.exe"
if defined A2SWE_FRAMEGEN_PYTHON set "VENV_PY=%A2SWE_FRAMEGEN_PYTHON%"
set "PORT=%~1"
if "%PORT%"=="" set "PORT=8501"

echo.
echo === a2swe FrameGen Studio ===
echo Working dir: %CD%
echo Target port: %PORT%
echo.

if not exist "%VENV_PY%" (
    echo [ERROR] Run pwsh -File scripts\toolbox.ps1 -Step RenderDeps from the a2swe workspace first.
    exit /b 1
)
set "PYTHONUTF8=1"
"%VENV_PY%" -m streamlit run app.py --server.address 127.0.0.1 --server.port "%PORT%" --browser.gatherUsageStats false
exit /b %errorlevel%

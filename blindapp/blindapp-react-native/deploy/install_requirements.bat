@echo off
echo ============================================
echo Installing Python Requirements (Fix SSL)
echo ============================================
echo.

REM Temporarily unset SSL certificate variables that may be causing issues
set SSL_CERT_FILE=
set REQUESTS_CA_BUNDLE=

echo Installing packages with trusted hosts...
echo.

python -m pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host files.pythonhosted.org -r requirements.txt

echo.
if %ERRORLEVEL% EQU 0 (
    echo ============================================
    echo ✅ Installation completed successfully!
    echo ============================================
) else (
    echo ============================================
    echo ❌ Installation failed. Trying alternative method...
    echo ============================================
    echo.
    echo Installing packages individually...
    python -m pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host files.pythonhosted.org fastapi
    python -m pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host files.pythonhosted.org uvicorn[standard]
    python -m pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host files.pythonhosted.org ultralytics
    python -m pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host files.pythonhosted.org torch torchvision
    python -m pip install --trusted-host pypi.org --trusted-host pypi.python.org --trusted-host files.pythonhosted.org pillow numpy pydantic
)

echo.
pause

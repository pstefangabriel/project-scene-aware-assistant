@echo off
echo ============================================
echo   YOLO Object Detection Server
echo   Model: YOLOv11 nano
echo   Port: 8000
echo ============================================
echo.

REM Check if dependencies are installed
python -c "import fastapi, uvicorn, ultralytics" 2>nul
if %ERRORLEVEL% NEQ 0 (
	echo WARNING: Dependencies not installed!
	echo.
	echo Installing requirements...
	call install_requirements.bat
	echo.
)

echo Starting server at http://127.0.0.1:8000
echo Press Ctrl+C to stop the server
echo.

python object_detection_server.py

if %ERRORLEVEL% NEQ 0 (
	echo.
	echo ERROR: Server failed to start!
	echo Check the error messages above.
	pause
)

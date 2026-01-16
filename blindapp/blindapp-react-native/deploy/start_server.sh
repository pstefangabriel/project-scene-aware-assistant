#!/bin/bash
# Start script for Mac/Linux

echo "=================================="
echo "YOLO Object Detection Server"
echo "=================================="
echo ""

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed"
    exit 1
fi

echo "✅ Python found: $(python3 --version)"
echo ""

# Check if requirements are installed
echo "📦 Checking dependencies..."
if ! python3 -c "import fastapi, uvicorn, ultralytics" 2>/dev/null; then
    echo "⚠️  Dependencies not installed. Installing..."
    pip3 install -r requirements.txt
else
    echo "✅ Dependencies installed"
fi

echo ""
echo "🚀 Starting server at http://127.0.0.1:8000"
echo "   Press Ctrl+C to stop"
echo ""

python3 object_detection_server.py

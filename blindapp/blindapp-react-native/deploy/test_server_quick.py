"""
Quick test script for the YOLO object detection server
"""
import requests
import base64
import json
from pathlib import Path

SERVER_URL = "http://127.0.0.1:8000"

def test_health():
    """Test health endpoint"""
    print("🔍 Testing health endpoint...")
    try:
        response = requests.get(f"{SERVER_URL}/health")
        if response.status_code == 200:
            print("✅ Health check passed:", response.json())
            return True
        else:
            print(f"❌ Health check failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Server not reachable: {e}")
        return False

def test_root():
    """Test root endpoint"""
    print("\n🔍 Testing root endpoint...")
    try:
        response = requests.get(f"{SERVER_URL}/")
        if response.status_code == 200:
            data = response.json()
            print("✅ Server info:", json.dumps(data, indent=2))
            return True
        else:
            print(f"❌ Root endpoint failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ Error: {e}")
        return False

def test_detection_with_sample():
    """Test object detection with a sample image"""
    print("\n🔍 Testing object detection...")
    
    # Create a simple test image (you can replace with actual image path)
    try:
        # Try to find a test image (you should provide your own)
        print("📸 Note: For a real test, provide a test image path")
        print("    Example: Replace this with an actual image file")
        return None
    except Exception as e:
        print(f"⚠️  No test image available: {e}")
        return None

def main():
    print("=" * 60)
    print("YOLO Object Detection Server Test")
    print("=" * 60)
    
    # Test server availability
    if not test_health():
        print("\n❌ Server is not running!")
        print("   Start it with: python object_detection_server.py")
        return
    
    # Test root endpoint
    test_root()
    
    # Test detection
    test_detection_with_sample()
    
    print("\n" + "=" * 60)
    print("✅ Basic tests completed")
    print("=" * 60)
    print("\nTo test detection with an image:")
    print("1. Take a photo and convert to base64")
    print("2. Send POST request to /detect with:")
    print('   {"image_base64": "your_base64_string"}')

if __name__ == "__main__":
    main()

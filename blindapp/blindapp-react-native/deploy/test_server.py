#!/usr/bin/env python3
"""
Test script for the YOLOv8 Object Detection Server
"""

import requests
import base64
import json
from PIL import Image
import io

def test_server():
    """Test the object detection server with a sample image"""

    # Create a simple test image (256x256 white image with a black square)
    img = Image.new('RGB', (256, 256), color='white')
    # Draw a black square in the center
    for x in range(100, 156):
        for y in range(100, 156):
            img.putpixel((x, y), (0, 0, 0))

    # Convert to base64
    buffer = io.BytesIO()
    img.save(buffer, format='JPEG')
    img_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')

    # Test data
    test_data = {
        "image_base64": img_base64
    }

    try:
        # Test health endpoint
        print("Testing health endpoint...")
        response = requests.get("http://127.0.0.1:8000/health")
        if response.status_code == 200:
            print("✅ Health check passed")
        else:
            print(f"❌ Health check failed: {response.status_code}")
            return

        # Test detection endpoint
        print("Testing detection endpoint...")
        response = requests.post(
            "http://127.0.0.1:8000/detect",
            json=test_data,
            headers={"Content-Type": "application/json"}
        )

        if response.status_code == 200:
            result = response.json()
            print("✅ Detection successful!")
            print(f"   Found {len(result.get('objects', []))} objects")

            for obj in result.get('objects', []):
                print(f"   - {obj['label']}: {obj['confidence']:.2f} confidence")

        else:
            print(f"❌ Detection failed: {response.status_code}")
            print(f"   Response: {response.text}")

    except requests.exceptions.ConnectionError:
        print("❌ Connection failed. Is the server running?")
        print("   Start the server with: python object_detection_server.py")
    except Exception as e:
        print(f"❌ Test failed: {e}")

if __name__ == "__main__":
    print("🧪 Testing YOLOv8 Object Detection Server")
    print("=" * 50)
    test_server()

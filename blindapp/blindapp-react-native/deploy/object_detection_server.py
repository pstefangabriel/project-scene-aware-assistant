from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import base64
import io
from PIL import Image
import numpy as np
from ultralytics import YOLO
import torch
import uvicorn
from typing import List, Optional
import os
import warnings

# Fix for PyTorch 2.6+ strict weights loading
# Monkey patch torch.load to use weights_only=False for ultralytics models
_original_torch_load = torch.load
def _patched_torch_load(f, *args, **kwargs):
    if 'weights_only' not in kwargs:
        kwargs['weights_only'] = False
    return _original_torch_load(f, *args, **kwargs)
torch.load = _patched_torch_load

app = FastAPI(title="Object Detection API", description="YOLO Object Detection Server")

# Get the path to the model
MODEL_PATH = os.path.join(os.path.dirname(__file__), '..', '..', 'models', 'Faster R-Cnn', 'yolo11n.pt')
# Fallback to local model if path doesn't exist
if not os.path.exists(MODEL_PATH):
    print(f"Warning: Model not found at {MODEL_PATH}, using default yolo11n.pt")
    MODEL_PATH = 'yolo11n.pt'

print(f"Loading YOLO model from: {MODEL_PATH}")

# Load YOLO model (YOLOv11 nano - pretrained with ultralytics)
model = YOLO(MODEL_PATH)

class DetectionRequest(BaseModel):
    image_base64: str

class DetectedObject(BaseModel):
    label: str
    confidence: float
    bbox: Optional[List[float]] = None  # [x, y, width, height]
    direction: Optional[str] = None

class DetectionResponse(BaseModel):
    objects: List[DetectedObject]

def calculate_direction(bbox: List[float], img_width: int, img_height: int) -> str:
    """Calculate direction based on bounding box position"""
    if not bbox or len(bbox) < 4:
        return "center"

    x, y, w, h = bbox
    left_edge = x
    right_edge = x + w

    # Check if object is fully in leftmost 20%
    left_threshold = img_width * 0.2
    if right_edge <= left_threshold:
        return 'left'

    # Check if object is fully in rightmost 20%
    right_threshold = img_width * 0.8
    if left_edge >= right_threshold:
        return 'right'

    # Everything else is center/front
    return 'front'

@app.post("/detect", response_model=DetectionResponse)
async def detect_objects(request: DetectionRequest):
    try:
        # Decode base64 image
        image_data = base64.b64decode(request.image_base64)
        image = Image.open(io.BytesIO(image_data)).convert('RGB')

        # Convert to numpy array
        img_array = np.array(image)
        img_height, img_width = img_array.shape[:2]

        # Run YOLOv8 inference
        results = model(img_array, conf=0.25, iou=0.6)

        objects = []

        # Process results
        if results and len(results) > 0:
            result = results[0]

            if result.boxes is not None:
                for box in result.boxes:
                    # Get bounding box coordinates
                    bbox_coords = box.xywh[0].cpu().numpy()  # [x_center, y_center, width, height]

                    # Convert to [x, y, width, height] format
                    x_center, y_center, width, height = bbox_coords
                    x = x_center - width / 2
                    y = y_center - height / 2

                    bbox = [float(x), float(y), float(width), float(height)]

                    # Get class name and confidence
                    class_id = int(box.cls[0])
                    confidence = float(box.conf[0])

                    # Get class name
                    class_name = model.names[class_id]

                    # Calculate direction
                    direction = calculate_direction(bbox, img_width, img_height)

                    detected_obj = DetectedObject(
                        label=class_name,
                        confidence=confidence,
                        bbox=bbox,
                        direction=direction
                    )
                    objects.append(detected_obj)

        return DetectionResponse(objects=objects)

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Detection failed: {str(e)}")

@app.get("/")
async def root():
    return {"message": "YOLO Object Detection API (YOLOv11)", "status": "running", "model": os.path.basename(MODEL_PATH)}

@app.get("/health")
async def health():
    return {"status": "healthy"}

if __name__ == "__main__":
    # Listen on all interfaces to allow Android emulator (10.0.2.2) and physical devices to connect
    uvicorn.run(app, host="0.0.0.0", port=8000)

# YOLOv11 Object Detection Server

This FastAPI server provides local object detection using the YOLOv11 nano model (pretrained with Ultralytics).

## Setup

1. Install Python dependencies:
```bash
pip install -r requirements.txt
```

2. Make sure the YOLO model exists at:
```
../../models/Faster R-Cnn/yolo11n.pt
```

If the model is not found, it will download the default yolo11n.pt model.

## Running the Server

### Windows:
```bash
start_server.bat
```

### Mac/Linux:
```bash
python object_detection_server.py
```

## API Endpoints

### POST /detect
Detects objects in a base64-encoded image.

**Request:**
```json
{
  "image_base64": "base64_encoded_image_string"
}
```

**Response:**
```json
{
  "objects": [
    {
      "label": "person",
      "confidence": 0.95,
      "bbox": [100, 50, 200, 300],
      "direction": "center"
    }
  ]
}
```

- `label`: Object class name
- `confidence`: Detection confidence (0-1)
- `bbox`: Bounding box [x, y, width, height]
- `direction`: Position in frame ("left", "center", "right")

### GET /
Returns server status and model information.

### GET /health
Health check endpoint.

## Configuration

- **Host**: 127.0.0.1 (localhost)
- **Port**: 8000
- **Confidence threshold**: 0.25
- **IOU threshold**: 0.6

## Model Details

Using YOLOv11 nano (yolo11n.pt) from Ultralytics:
- Fast inference speed
- Good accuracy for real-time detection
- Pre-trained on COCO dataset (80 classes)
- Optimized for edge devices

## Common Classes Detected

person, bicycle, car, motorcycle, bus, truck, traffic light, fire hydrant, stop sign, parking meter, bench, bird, cat, dog, backpack, umbrella, handbag, tie, suitcase, frisbee, skis, snowboard, sports ball, kite, baseball bat, baseball glove, skateboard, surfboard, tennis racket, bottle, wine glass, cup, fork, knife, spoon, bowl, banana, apple, sandwich, orange, broccoli, carrot, hot dog, pizza, donut, cake, chair, couch, potted plant, bed, dining table, toilet, tv, laptop, mouse, remote, keyboard, cell phone, microwave, oven, toaster, sink, refrigerator, book, clock, vase, scissors, teddy bear, hair drier, toothbrush

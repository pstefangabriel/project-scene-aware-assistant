# Blindapp React Native - Object Detection Setup

## Overview

The BlindApp now uses a **local YOLOv11 model** instead of the remote DETR-50 model for faster and more accurate object detection. The system falls back to HuggingFace models if the local server is unavailable.

## Architecture

```
┌─────────────────────────────────────────────┐
│  React Native App (blindapp-react-native)  │
│  - useObjectDetection hook                  │
└──────────────────┬──────────────────────────┘
                   │
                   ├─ (1) Local YOLO Server (Priority)
                   │    └─ http://127.0.0.1:8000/detect
                   │       └─ YOLOv11 nano model
                   │          (models/Faster R-Cnn/yolo11n.pt)
                   │
                   └─ (2) Fallback: HuggingFace API
                        ├─ DETR-resnet-50
                        ├─ YOLOS-small
                        └─ Moondream (optional)
```

## Quick Start

### 1. Install Python Dependencies

```bash
cd blindapp-react-native/deploy
pip install -r requirements.txt
```

### 2. Start the YOLO Server

**Windows:**
```bash
start_server.bat
```

**Mac/Linux:**
```bash
python object_detection_server.py
```

The server will start at `http://127.0.0.1:8000`

### 3. Run the React Native App

```bash
cd ..
npm install
npm start
```

## Model Details

### YOLOv11 Nano (yolo11n.pt)
- **Source**: Ultralytics pretrained model
- **Location**: `models/Faster R-Cnn/yolo11n.pt`
- **Classes**: 80 COCO classes (person, car, bicycle, etc.)
- **Performance**: 
  - Fast inference (~30-60 FPS on CPU)
  - Good accuracy for real-time detection
  - Optimized for edge devices

### Fallback: DETR-50
- **Source**: HuggingFace Inference API
- **Model**: facebook/detr-resnet-50
- **Used when**: Local server is unavailable
- **Performance**: Slower (cloud-based), requires API token

## Configuration

### App Configuration (`app.json`)

```json
{
  "expo": {
    "extra": {
      "OBJECTS_URL": "http://127.0.0.1:8000/detect",
      "HF_API_TOKEN": "your_huggingface_token_here"
    }
  }
}
```

### Environment Variables

You can also use `.env` or `app.json` to configure:

- `OBJECTS_URL`: Local YOLO server endpoint
- `HF_API_TOKEN`: HuggingFace API token (for fallback)
- `USE_MOONDREAM`: Enable Moondream vision-language model
- `MOONDREAM_MODEL`: Moondream model name

## API Reference

### POST /detect

**Request:**
```json
{
  "image_base64": "base64_encoded_jpeg_string"
}
```

**Response:**
```json
{
  "objects": [
    {
      "label": "person",
      "confidence": 0.92,
      "bbox": [120, 50, 180, 320],
      "direction": "center"
    },
    {
      "label": "car",
      "confidence": 0.87,
      "bbox": [400, 200, 250, 150],
      "direction": "right"
    }
  ]
}
```

**Fields:**
- `label`: Object class name
- `confidence`: Detection confidence (0-1)
- `bbox`: Bounding box `[x, y, width, height]` in pixels
- `direction`: Spatial position (`left`, `center`, `right`)

### GET /

Server status and model information.

### GET /health

Health check endpoint.

## Detection Flow

1. **Capture image** → Convert to base64
2. **Send to local YOLO server** (if available)
   - Success → Return detections
   - Fail → Continue to step 3
3. **Fallback to HuggingFace API**
   - Try DETR-50
   - Try YOLOS-small
   - Try Moondream (if enabled)
4. **Process detections**
   - Calculate direction (left/center/right)
   - Extract dominant colors
   - Format for TTS output

## Troubleshooting

### Local server not working

1. Check if Python server is running:
   ```bash
   curl http://127.0.0.1:8000/health
   ```

2. Check model file exists:
   ```bash
   ls ../../models/Faster\ R-Cnn/yolo11n.pt
   ```

3. Check Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Check logs in terminal running the server

### App not connecting to server

1. Make sure server is running on the same machine
2. Check `OBJECTS_URL` in `app.json` or `config.ts`
3. For physical devices, use your machine's IP:
   ```json
   "OBJECTS_URL": "http://192.168.1.100:8000/detect"
   ```

### Poor detection quality

1. Adjust confidence threshold in `object_detection_server.py`:
   ```python
   results = model(img_array, conf=0.25, iou=0.6)
   ```

2. Try a larger model (yolo11s.pt, yolo11m.pt):
   ```python
   model = YOLO('yolo11s.pt')  # Small model (better accuracy)
   ```

## Performance Comparison

| Model | Speed | Accuracy | Resource Usage | Notes |
|-------|-------|----------|----------------|-------|
| YOLOv11 nano (local) | ⚡⚡⚡ | ⭐⭐⭐ | Low | Recommended |
| YOLOv11 small (local) | ⚡⚡ | ⭐⭐⭐⭐ | Medium | Better accuracy |
| DETR-50 (cloud) | ⚡ | ⭐⭐⭐⭐ | None (cloud) | Fallback only |

## Next Steps

- [ ] Fine-tune YOLOv11 on custom dataset (see `models/yolov8/`)
- [ ] Deploy server to cloud (AWS, GCP, Azure)
- [ ] Add GPU support for faster inference
- [ ] Implement object tracking for video
- [ ] Add custom classes for accessibility features

## Support

For issues or questions:
1. Check server logs
2. Review React Native app logs
3. Verify model file integrity
4. Test with sample images

## License

Make sure to comply with Ultralytics YOLO license when using the models.

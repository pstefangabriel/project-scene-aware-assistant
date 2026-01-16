# BlindApp Architecture - Object Detection System

```
┌─────────────────────────────────────────────────────────────────────┐
│                     BlindApp React Native                           │
│                  (Scene-Aware Assistant for Blind)                  │
└───────────────────────────┬─────────────────────────────────────────┘
                            │
                            │ Camera captures image
                            │
                            ▼
                ┌───────────────────────┐
                │  Detector Component   │
                │  (Detector.tsx)       │
                └───────────┬───────────┘
                            │
                            │ Converts to base64
                            │
                            ▼
              ┌─────────────────────────────┐
              │  useObjectDetection Hook    │
              │  (useObjectDetection.ts)    │
              └──────────┬──────────────────┘
                         │
                         │
        ┌────────────────┴─────────────────┐
        │                                  │
        ▼ PRIORITY                         ▼ FALLBACK
┌──────────────────────┐          ┌──────────────────────┐
│   Local YOLO Server  │          │  HuggingFace API     │
│   (FastAPI)          │          │  (Cloud)             │
│                      │          │                      │
│ Endpoint:            │          │ Models:              │
│ 127.0.0.1:8000       │          │ - DETR-50            │
│                      │          │ - YOLOS-small        │
│ Model:               │          │ - Moondream (opt)    │
│ YOLOv11 nano         │          │                      │
│ (yolo11n.pt)         │          │ Requires:            │
│                      │          │ HF_API_TOKEN         │
│ Location:            │          │                      │
│ models/Faster R-Cnn/ │          │ Slower, Cloud-based  │
│                      │          │                      │
│ Fast, Local, Free    │          │                      │
└──────────┬───────────┘          └──────────┬───────────┘
           │                                 │
           │ Success                         │ If local fails
           ▼                                 ▼
           └─────────────┬───────────────────┘
                         │
                         │ JSON Response
                         │ { objects: [...] }
                         ▼
              ┌──────────────────────┐
              │  Process Detections  │
              │  - Calculate direction│
              │  - Extract colors     │
              │  - Format for TTS     │
              └──────────┬───────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │  Voice Output        │
              │  (Text-to-Speech)    │
              │  "Person ahead,      │
              │   wearing blue"      │
              └──────────────────────┘
```

## Component Details

### 1. React Native App Layer
- **Camera**: Captures scene
- **Detector.tsx**: UI component for detection
- **useObjectDetection.ts**: Core detection logic

### 2. Local YOLO Server (Priority)
```
FastAPI Server
├── Endpoint: POST /detect
├── Model: YOLOv11 nano (yolo11n.pt)
├── Location: models/Faster R-Cnn/
├── Performance: 30-60 FPS
├── Classes: 80 COCO classes
└── Benefits:
    ├── Fast (local processing)
    ├── Private (no cloud)
    ├── Offline (no internet)
    └── Free (no API costs)
```

### 3. HuggingFace Fallback (Cloud)
```
HuggingFace Inference API
├── Model 1: DETR-50 (facebook/detr-resnet-50)
├── Model 2: YOLOS-small (hustvl/yolos-small)
├── Model 3: Moondream (vikhyatk/moondream2) [Optional]
└── Used when:
    ├── Local server unavailable
    ├── Network connection available
    └── HF_API_TOKEN configured
```

## Data Flow

```
1. User Action
   └─> Voice command: "What's in front of me?"

2. Image Capture
   └─> Camera takes photo → JPEG → Base64

3. Detection Request
   └─> Try Local Server
       ├─ Success → Use YOLOv11 results
       └─ Fail → Try HuggingFace
           ├─ Try DETR-50
           ├─ Try YOLOS-small
           └─ Try Moondream (if enabled)

4. Process Results
   └─> For each object:
       ├─ Extract: label, confidence, bbox
       ├─ Calculate: direction (left/center/right)
       ├─ Analyze: dominant color
       └─ Format: "person ahead wearing blue"

5. Voice Output
   └─> Text-to-Speech announcement
```

## Detection Response Format

```json
{
  "objects": [
    {
      "label": "person",
      "confidence": 0.92,
      "bbox": [120, 50, 180, 320],
      "direction": "center",
      "colorName": "blue"
    },
    {
      "label": "car",
      "confidence": 0.87,
      "bbox": [400, 200, 250, 150],
      "direction": "right",
      "colorName": "red"
    }
  ]
}
```

## Performance Comparison

| Metric | Local YOLO | Cloud DETR-50 |
|--------|-----------|---------------|
| Latency | 50-100ms | 1-3 seconds |
| FPS | 30-60 | 2-5 |
| Network | Not needed | Required |
| Privacy | 100% local | Cloud-based |
| Cost | Free | API costs |
| Accuracy | Good (⭐⭐⭐) | Very good (⭐⭐⭐⭐) |

## Technology Stack

### Backend (Local Server)
- **FastAPI**: Web framework
- **Ultralytics**: YOLO model framework
- **PyTorch**: Deep learning backend
- **Pillow**: Image processing
- **NumPy**: Array operations

### Frontend (React Native)
- **React Native**: Mobile framework
- **Expo**: Development platform
- **TypeScript**: Type-safe code
- **Buffer/JPEG-JS**: Image encoding

### AI Models
- **YOLOv11 nano**: Object detection
- **Whisper Large v3**: Speech-to-text
- **TTS Engine**: Text-to-speech

## File Structure

```
blindapp-react-native/
├── src/
│   ├── components/
│   │   └── Detector.tsx          # Camera & detection UI
│   ├── hooks/
│   │   ├── useObjectDetection.ts # Detection logic
│   │   ├── useVoiceCommand.ts    # Speech-to-text
│   │   └── useOcr.ts             # Text recognition
│   └── config.ts                 # Configuration
└── deploy/
    ├── object_detection_server.py # FastAPI server
    ├── requirements.txt           # Python deps
    ├── start_server.bat          # Windows startup
    ├── start_server.sh           # Unix startup
    └── README.md                 # Documentation

models/
└── Faster R-Cnn/
    └── yolo11n.pt                # YOLOv11 model
```

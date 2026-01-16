# 🚀 Quick Start Guide - BlindApp Object Detection

## ⚡ Super Quick Start (3 Steps)

### 1. Install Dependencies
```bash
cd blindapp-react-native/deploy
pip install -r requirements.txt
```

### 2. Start Server
```bash
# Windows
start_server.bat

# Mac/Linux
python object_detection_server.py
```

### 3. Run App
```bash
cd ..
npm start
```

✅ Done! The app now uses local YOLOv11 for object detection.

---

## 📋 What You Get

| Feature | Before (DETR-50) | After (YOLOv11) |
|---------|------------------|-----------------|
| Speed | 🐌 2-5 FPS | ⚡ 30-60 FPS |
| Works Offline | ❌ No | ✅ Yes |
| Privacy | ❌ Cloud | ✅ Local |
| Latency | 1-3 seconds | 50-100ms |
| Cost | 💰 API fees | ✅ Free |

---

## 🧪 Test the Server

```bash
# 1. Check if running
curl http://127.0.0.1:8000/health

# 2. Get server info
curl http://127.0.0.1:8000/

# 3. Run test script
python test_server_quick.py
```

---

## 🔧 Configuration Files

### Server Side
- `object_detection_server.py` - Main server
- `requirements.txt` - Python dependencies

### App Side
- `src/config.ts` - Endpoint configuration
- `src/hooks/useObjectDetection.ts` - Detection logic

---

## 📱 For Physical Devices

If testing on a physical device (not emulator):

1. Find your computer's IP:
   ```bash
   # Windows
   ipconfig
   
   # Mac/Linux
   ifconfig
   ```

2. Update `app.json`:
   ```json
   {
     "expo": {
       "extra": {
         "OBJECTS_URL": "http://192.168.1.XXX:8000/detect"
       }
     }
   }
   ```

3. Make sure both devices are on same WiFi

---

## 🐛 Common Issues

### "Server not reachable"
- ✅ Check if server is running
- ✅ Check firewall settings
- ✅ Use `127.0.0.1` for emulator
- ✅ Use computer IP for physical device

### "Module not found"
```bash
pip install -r requirements.txt
```

### "Model not found"
- Server will auto-download `yolo11n.pt`
- Or copy from: `models/Faster R-Cnn/yolo11n.pt`

### "ImportError: cannot import name 'YOLO'"
```bash
pip install --upgrade ultralytics
```

---

## 📊 API Quick Reference

### Detect Objects
```bash
POST http://127.0.0.1:8000/detect

Request:
{
  "image_base64": "your_base64_image"
}

Response:
{
  "objects": [
    {
      "label": "person",
      "confidence": 0.92,
      "bbox": [100, 50, 200, 300],
      "direction": "center"
    }
  ]
}
```

---

## 🎯 Detection Classes

80 COCO classes including:

**People & Animals:**
person, dog, cat, bird, horse, sheep, cow, elephant, bear, zebra, giraffe

**Vehicles:**
car, truck, bus, motorcycle, bicycle, train, boat, airplane

**Urban Objects:**
traffic light, stop sign, parking meter, bench, fire hydrant

**Indoor:**
chair, couch, bed, dining table, toilet, tv, laptop, keyboard, mouse, cell phone

**And 50+ more...**

---

## 🚀 Performance Tips

### For Better Speed
- Use YOLOv11 nano (default) ✅
- Lower confidence threshold: `conf=0.15`
- Use GPU (requires CUDA setup)

### For Better Accuracy
- Use YOLOv11 small: Change to `yolo11s.pt`
- Higher confidence threshold: `conf=0.35`
- Fine-tune on custom dataset

---

## 📚 Documentation

- **Complete Setup**: See [YOLO_SETUP.md](../../YOLO_SETUP.md)
- **Architecture**: See [ARCHITECTURE.md](../../ARCHITECTURE.md)
- **Migration Notes**: See [MIGRATION_SUMMARY.md](../../MIGRATION_SUMMARY.md)

---

## 💡 Next Steps

1. ✅ **Test with real images** - Take photos and verify detection
2. ✅ **Adjust confidence** - Tune for your use case
3. 📈 **Consider GPU** - Much faster inference
4. 🎨 **Fine-tune model** - Train on specific scenarios
5. ☁️ **Deploy to cloud** - For remote access

---

## 🆘 Need Help?

1. Check logs: Server terminal + React Native console
2. Test manually: `python test_server_quick.py`
3. Verify model: Check file exists and size (~5MB)
4. Network: Test with `curl` or Postman

---

**Status**: ✅ Ready to use  
**Model**: YOLOv11 nano  
**Framework**: FastAPI + Ultralytics  
**Fallback**: DETR-50 (HuggingFace)

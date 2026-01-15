# train_rtdetr.py (Final Corrected Version)
from ultralytics import RTDETR

# This block is MANDATORY for workers > 0 on Windows
if __name__ == '__main__':
    # ATENȚIE: Verifică dacă modelul rtdetr-r50.yaml există sau poate fi descărcat de Ultralytics.
    model = RTDETR('rtdetr-resnet50.yaml') 

    model.train(
        # Use the ABSOLUTE path for data (safest way to avoid 'file not found' errors)
        data='C:/Users/ricir/OneDrive/Desktop/Anul_2/Semestrul_2/AI/projects-scene-aware-assistant/Faster R-Cnn/sanpo.yaml',
        epochs=20, 
        imgsz=640, 
        batch=2,           
        workers=4,         # Now this should work!
        optimizer='AdamW',
        lr0=0.0003, 
        mosaic=0.5,
        mixup=0.0,
        copy_paste=0.1,
        erasing=0.4,
        hsv_h=0.03, hsv_s=0.8, hsv_v=0.5,
        translate=0.15, scale=0.7, shear=2.0, degrees=5.0, perspective=0.0005,
        fliplr=0.5,
        box=7.5, 
        cls=0.5, 
        dfl=1.5,
        cos_lr=True, 
        patience=20, 
        val=True,
        verbose=True,
        fraction=1.0 
    )
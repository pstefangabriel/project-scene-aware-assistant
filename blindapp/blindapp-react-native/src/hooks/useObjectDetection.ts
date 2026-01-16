import { useState } from 'react';
import { Buffer } from 'buffer';
import jpeg from 'jpeg-js';
import { OBJECTS_URL, HF_API_TOKEN, USE_MOONDREAM, MOONDREAM_MODEL } from '../config';

export interface DetectedObject {
  label: string;
  confidence: number;
  bbox?: [number, number, number, number]; // [x, y, width, height]
  colorName?: string;
  direction?: string; // e.g., "center", "top left", "bottom right"
}

export type DetectionBackendMode = 'local' | 'remote';

const ENDPOINT = OBJECTS_URL; // Configure via app.json > expo.extra.OBJECTS_URL

interface ObjectDetectionHook {
  loading: boolean;
  objects: DetectedObject[];
  detectBase64: (base64: string) => Promise<DetectedObject[]>;
  backendMode: DetectionBackendMode;
  setBackendMode: (mode: DetectionBackendMode) => void;
  localStatus: 'unavailable' | 'available' | 'fallback' | null;
}

export function useObjectDetection(): ObjectDetectionHook {
  const [loading, setLoading] = useState(false);
  const [objects, setObjects] = useState<DetectedObject[]>([]);
  const [backendMode, setBackendMode] = useState<DetectionBackendMode>('local');
  const [localStatus, setLocalStatus] = useState<'unavailable' | 'available' | 'fallback' | null>(null);

  const detectBase64 = async (base64: string): Promise<DetectedObject[]> => {
    setLoading(true);
    // Reset local status for each detection attempt when in local mode
    if (backendMode === 'local') {
      setLocalStatus(null);
    }
    console.log('🔍 [OBJECTS] Starting detection, base64 length:', base64.length);
    console.log('🔍 [OBJECTS] Backend mode:', backendMode);
    try {
      // Try local YOLO server if mode is set to local
      if (backendMode === 'local' && ENDPOINT) {
        console.log(`🔄 [OBJECTS] Trying local YOLO server: ${ENDPOINT}`);
        try {
          const controller = new AbortController();
          const id = setTimeout(() => controller.abort(), 15000);
          const res = await fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image_base64: base64 }),
            signal: controller.signal
          });
          clearTimeout(id);
          if (res.ok) {
            const data = await res.json();
            const payload = Array.isArray(data.objects) ? data.objects : [];
            console.log(`✅ [OBJECTS] Local YOLO detected ${payload.length} objects`);
            setLocalStatus('available');
            setObjects(payload);
            return payload;
          } else {
            console.warn(`⚠️  [OBJECTS] Local server responded with ${res.status}, falling back to HuggingFace`);
            setLocalStatus('fallback');
          }
        } catch (localError) {
          console.warn('⚠️  [OBJECTS] Local server unavailable, falling back to HuggingFace:', (localError as any).message);
          setLocalStatus('unavailable');
        }
      }

      if (!HF_API_TOKEN) {
        console.warn('Object detection endpoint is not set. Configure expo.extra.OBJECTS_URL or HF_API_TOKEN');
        if (backendMode === 'local') {
          console.error('❌ [OBJECTS] Local mode failed and no remote fallback available (missing HF_API_TOKEN)');
        }
        setObjects([]);
        return [];
      }

      // Hugging Face Moondream vision-language model (optional caption→objects)
      if (USE_MOONDREAM) {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), 25000);
        const prompt = 'List distinct everyday objects visible. Respond ONLY with a JSON array of lowercase singular nouns.';
        // Try primary format first (nested inputs)
        let res = await fetch(`https://api-inference.huggingface.co/models/${MOONDREAM_MODEL}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${HF_API_TOKEN}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ inputs: { question: prompt, image: base64 } }),
          signal: controller.signal
        });
        if (!res.ok) {
          // Fallback simpler format
          res = await fetch(`https://api-inference.huggingface.co/models/${MOONDREAM_MODEL}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${HF_API_TOKEN}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ inputs: prompt, image: base64 })
          });
        }
        clearTimeout(id);
        if (!res.ok) {
          // Capture body text for diagnostics
          let bodyText = '';
          try { bodyText = await res.text(); } catch {}
          console.warn('Moondream response non-OK', res.status, bodyText.slice(0,140));
          // Fallback to DETR if Moondream failed
        } else {
          const data = await res.json();
          let text: string = '';
          if (typeof data === 'string') text = data;
          else if (data) {
            text = (data.answer || data.generated_text || (Array.isArray(data) ? data[0]?.generated_text : '') || '').toString();
          }
          let items: string[] = [];
          try {
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed)) items = parsed.map(v => String(v));
          } catch (_) {
            items = text.split(/[,\n]/g).map(s => s.trim());
          }
          const cleaned = items
            .map(w => w.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim())
            .filter(Boolean);
          if (cleaned.length) {
            const moondreamObjects = cleaned.map(label => ({ label, confidence: 0.99 }));
            setObjects(moondreamObjects);
            return moondreamObjects;
          } else {
            console.warn('Moondream returned no parsable objects, falling back to DETR');
          }
        }
        // Continue to DETR fallback below
      }

      // Hugging Face Inference - Try multiple object detection models
      const bytes = Buffer.from(base64, 'base64');
      
      // Helper function to calculate direction from bounding box
      // Only label as left/right if object is FULLY in the leftmost/rightmost 20%
      // Returns: 'front', 'left', 'right'
      const calculateDirection = (bbox: [number, number, number, number], imgWidth: number, imgHeight: number): string => {
        const [x, y, w, h] = bbox;
        const leftEdge = x;
        const rightEdge = x + w;
        
        // Check if object is fully in leftmost 20%
        const leftThreshold = imgWidth * 0.2;
        if (rightEdge <= leftThreshold) {
          return 'left';
        }
        
        // Check if object is fully in rightmost 20%
        const rightThreshold = imgWidth * 0.8;
        if (leftEdge >= rightThreshold) {
          return 'right';
        }
        
        // Everything else is center/front
        return 'front';
      };
      
      // Helper function to try a model with retry logic
      const tryModel = async (modelUrl: string, modelName: string): Promise<DetectedObject[] | null> => {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), 45000);
        // Use the new router endpoint format - try both raw bytes and base64 JSON formats
        let res = await fetch(modelUrl + '?wait_for_model=true', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${HF_API_TOKEN}`,
            'Content-Type': 'image/jpeg'
          },
          body: bytes,
          signal: controller.signal
        });
        clearTimeout(id);
        
        // Handle 503 model loading errors with retry
        if (res.status === 503) {
          const errorData = await res.json().catch(() => ({}));
          if (errorData.error && (errorData.error.includes('loading') || errorData.estimated_time)) {
            const waitTime = (errorData.estimated_time || 10) * 1000;
            await new Promise(resolve => setTimeout(resolve, Math.min(waitTime, 30000)));
            const retryController = new AbortController();
            const retryId = setTimeout(() => retryController.abort(), 45000);
            res = await fetch(modelUrl + '?wait_for_model=true', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${HF_API_TOKEN}`,
                'Content-Type': 'image/jpeg'
              },
              body: bytes,
              signal: retryController.signal
            });
            clearTimeout(retryId);
          }
        }
        
        if (!res.ok) {
          if (res.status !== 401) {
            console.warn(`${modelName} failed:`, res.status);
          }
          return null;
        }
        
        const data = await res.json();
        
        // Handle error responses from Hugging Face
        if (data && typeof data === 'object' && data.error && !Array.isArray(data)) {
          console.warn(`${modelName} API error:`, data.error);
          return null;
        }
        
        // Parse different response formats
        let objects: DetectedObject[] = [];
        let imageWidth = 640;
        let imageHeight = 480;
        
        // Get image dimensions for direction calculation
        try {
          const { width, height } = jpeg.decode(bytes, { useTArray: false });
          imageWidth = width;
          imageHeight = height;
        } catch {}
        
        if (Array.isArray(data)) {
          objects = data.map((d: any) => {
            const bbox: [number, number, number, number] | undefined = d?.box 
              ? [
                 Number(d.box.xmin ?? d.box.x1 ?? d.box[0] ?? 0), 
                 Number(d.box.ymin ?? d.box.y1 ?? d.box[1] ?? 0), 
                 Number((d.box.xmax ?? d.box.x2 ?? d.box[2] ?? d.box.xmin ?? d.box.x1 ?? d.box[0] ?? 0) - (d.box.xmin ?? d.box.x1 ?? d.box[0] ?? 0)), 
                 Number((d.box.ymax ?? d.box.y2 ?? d.box[3] ?? d.box.ymin ?? d.box.y1 ?? d.box[1] ?? 0) - (d.box.ymin ?? d.box.y1 ?? d.box[1] ?? 0))
                ] as [number, number, number, number]
              : undefined;
            return {
              label: d?.label ?? d?.class ?? 'object',
              confidence: Number(d?.score ?? d?.confidence ?? 0),
              bbox,
              direction: bbox ? calculateDirection(bbox, imageWidth, imageHeight) : undefined
            };
          });
        } else if (data.predictions && Array.isArray(data.predictions)) {
          objects = data.predictions.map((d: any) => {
            const bbox: [number, number, number, number] | undefined = d?.box 
              ? [Number(d.box.xmin), Number(d.box.ymin), Number(d.box.width), Number(d.box.height)] as [number, number, number, number]
              : undefined;
            return {
              label: d?.label ?? d?.class ?? 'object',
              confidence: Number(d?.score ?? d?.confidence ?? 0),
              bbox,
              direction: bbox ? calculateDirection(bbox, imageWidth, imageHeight) : undefined
            };
          });
        } else if (data.objects && Array.isArray(data.objects)) {
          objects = data.objects.map((d: any) => {
            const bbox: [number, number, number, number] | undefined = d?.bbox && Array.isArray(d.bbox) && d.bbox.length >= 4
              ? [Number(d.bbox[0]), Number(d.bbox[1]), Number(d.bbox[2]), Number(d.bbox[3])] as [number, number, number, number]
              : undefined;
            return {
              label: d?.label ?? d?.class ?? 'object',
              confidence: Number(d?.score ?? d?.confidence ?? 0),
              bbox,
              direction: bbox ? calculateDirection(bbox, imageWidth, imageHeight) : undefined
            };
          });
        }
        
        if (objects.length > 0) {
          return annotateBoxColors(base64, objects);
        }
        return null;
      };

      // Try models in order - using the new router endpoint format
      const models = [
        { url: 'https://router.huggingface.co/hf-inference/models/facebook/detr-resnet-50', name: 'DETR-50' },
        { url: 'https://api-inference.huggingface.co/models/facebook/detr-resnet-50', name: 'DETR-50-legacy' },
        { url: 'https://router.huggingface.co/hf-inference/models/hustvl/yolos-small', name: 'YOLOS-small' }
      ];
      
      for (const model of models) {
        console.log(`🔄 [OBJECTS] Trying model: ${model.name}`);
        const result = await tryModel(model.url, model.name);
        if (result) {
          console.log(`✅ [OBJECTS] Success with ${model.name}! Detected ${result.length} objects`);
          setObjects(result);
          return result;
        }
        console.log(`❌ [OBJECTS] ${model.name} failed, trying next model...`);
      }
      
      // All models failed
      console.warn('❌ [OBJECTS] All object detection models failed');
      setObjects([]);
      return [];
    } catch (e) {
      console.error('❌ [OBJECTS] Detection error:', (e as any).message);
      setObjects([]);
      return [];
    } finally {
      setLoading(false);
      console.log('🏁 [OBJECTS] Detection completed');
    }
  };

  return { loading, objects, detectBase64, backendMode, setBackendMode, localStatus };
}

function annotateBoxColors(base64: string, items: DetectedObject[]): DetectedObject[] {
  if (!items.some(item => item.bbox)) return items;
  try {
    const bytes = Buffer.from(base64, 'base64');
    const { data, width, height } = jpeg.decode(bytes, { useTArray: true });
    if (!width || !height) return items;
    return items.map(item => {
      if (!item.bbox) return item;
      const color = dominantColorNameForBox(data, width, height, item.bbox);
      return color ? { ...item, colorName: color } : item;
    });
  } catch (e) {
    console.warn('annotateBoxColors error', (e as any).message);
    return items;
  }
}

function dominantColorNameForBox(data: Uint8Array, width: number, height: number, bbox: [number, number, number, number]): string | undefined {
  const [x, y, w, h] = bbox;
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(width, Math.ceil(x + w));
  const y1 = Math.min(height, Math.ceil(y + h));
  if (x1 <= x0 || y1 <= y0) return undefined;
  const stride = Math.max(1, Math.floor(Math.min(w, h) / 25));
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let n = 0;
  for (let row = y0; row < y1; row += stride) {
    const rowIdx = row * width * 4;
    for (let col = x0; col < x1; col += stride) {
      const idx = rowIdx + col * 4;
      rSum += data[idx];
      gSum += data[idx + 1];
      bSum += data[idx + 2];
      n += 1;
    }
  }
  if (!n) return undefined;
  const r = Math.round(rSum / n);
  const g = Math.round(gSum / n);
  const b = Math.round(bSum / n);
  return nearestColorName(r, g, b);
}

type NamedColor = { name: string; r: number; g: number; b: number };
const NAMED: NamedColor[] = [
  { name: 'black', r: 0, g: 0, b: 0 },
  { name: 'white', r: 255, g: 255, b: 255 },
  { name: 'gray', r: 128, g: 128, b: 128 },
  { name: 'red', r: 255, g: 0, b: 0 },
  { name: 'green', r: 0, g: 128, b: 0 },
  { name: 'blue', r: 0, g: 0, b: 255 },
  { name: 'yellow', r: 255, g: 255, b: 0 },
  { name: 'cyan', r: 0, g: 255, b: 255 },
  { name: 'magenta', r: 255, g: 0, b: 255 },
  { name: 'orange', r: 255, g: 165, b: 0 },
  { name: 'purple', r: 128, g: 0, b: 128 },
  { name: 'pink', r: 255, g: 105, b: 180 },
  { name: 'brown', r: 165, g: 42, b: 42 },
  { name: 'navy', r: 0, g: 0, b: 128 },
  { name: 'teal', r: 0, g: 128, b: 128 },
  { name: 'lime', r: 0, g: 255, b: 0 },
  { name: 'olive', r: 128, g: 128, b: 0 },
  { name: 'maroon', r: 128, g: 0, b: 0 },
  { name: 'silver', r: 192, g: 192, b: 192 },
  { name: 'gold', r: 255, g: 215, b: 0 }
];

function nearestColorName(r: number, g: number, b: number): string {
  let best = NAMED[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const color of NAMED) {
    const dr = r - color.r;
    const dg = g - color.g;
    const db = b - color.b;
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = color;
    }
  }
  return best.name;
}


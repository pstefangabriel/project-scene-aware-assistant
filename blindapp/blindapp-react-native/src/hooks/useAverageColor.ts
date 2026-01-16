import { useState } from 'react';
import { Buffer } from 'buffer';
import jpeg from 'jpeg-js';

export function useAverageColor() {
  const [color, setColor] = useState<string>('unknown');
  const [loading, setLoading] = useState(false);

  const computeBase64 = async (base64: string) => {
    setLoading(true);
    try {
      const bytes = Buffer.from(base64, 'base64');
      const { data, width, height } = jpeg.decode(bytes, { useTArray: true });
      if (!width || !height) {
        setColor('unknown');
        return;
      }

      // Focus on the center region to avoid averaging the entire scene to gray
      const x0 = Math.floor(width * 0.30);
      const x1 = Math.ceil(width * 0.70);
      const y0 = Math.floor(height * 0.30);
      const y1 = Math.ceil(height * 0.70);

      // Adaptive stride to keep performance reasonable for high-res images
      const baseStride = Math.max(2, Math.floor(Math.min(width, height) / 200));

      // Accumulators for center average
      let rSum = 0, gSum = 0, bSum = 0, n = 0;

      // Simple dominant color via 4-bit per channel quantization
      type Bin = { count: number; r: number; g: number; b: number };
      const bins = new Map<number, Bin>();

      for (let y = y0; y < y1; y += baseStride) {
        const row = y * width * 4;
        for (let x = x0; x < x1; x += baseStride) {
          const idx = row + x * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          rSum += r; gSum += g; bSum += b; n++;

          const br = r >> 4; // 0..15
          const bg = g >> 4;
          const bb = b >> 4;
          const key = (br << 8) | (bg << 4) | bb;
          const bin = bins.get(key) || { count: 0, r: 0, g: 0, b: 0 };
          bin.count += 1;
          bin.r += r; bin.g += g; bin.b += b;
          bins.set(key, bin);
        }
      }

      if (!n) {
        setColor('unknown');
        return;
      }

      // Average color of the center
      const avgR = Math.round(rSum / n);
      const avgG = Math.round(gSum / n);
      const avgB = Math.round(bSum / n);

      // Dominant bin
      let bestKey = -1; let best: Bin | null = null;
      for (const [k, bin] of bins) {
        if (!best || bin.count > best.count) { best = bin; bestKey = k; }
      }

      let name: string;
      if (best && best.count > n * 0.02) {
        // If dominant cluster is at least 2% of samples, use it
        const dR = Math.round(best.r / best.count);
        const dG = Math.round(best.g / best.count);
        const dB = Math.round(best.b / best.count);
        name = nearestColorName(dR, dG, dB);
      } else {
        // Otherwise fallback to center average
        name = nearestColorName(avgR, avgG, avgB);
      }

      setColor(name);
    } catch (e) {
      console.warn('Average color error', (e as any).message);
      setColor('unknown');
    } finally {
      setLoading(false);
    }
  };

  return { color, loading, computeBase64 };
}

type Named = { name: string; r: number; g: number; b: number };
const NAMED: Named[] = [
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

function nearestColorName(r: number, g: number, b: number) {
  let best = NAMED[0];
  let bestD = Infinity;
  for (const c of NAMED) {
    const dr = r - c.r;
    const dg = g - c.g;
    const db = b - c.b;
    const d = dr * dr + dg * dg + db * db;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best.name;
}

import { useState } from 'react';
import { OCR_API_KEY, OCR_URL } from '../config';

// Simple OCR via OCR.Space public API. For production, replace with your own backend or API key.
// Note: The 'helloworld' key is rate-limited and for testing only.

export function useOcr() {
  const [text, setText] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognizeBase64 = async (base64: string) => {
    setLoading(true);
    setError(null);
    setText('');
    try {
      const form = new FormData();
      form.append('base64Image', `data:image/jpg;base64,${base64}`);
      form.append('language', 'eng');
      form.append('scale', 'true');
      form.append('OCREngine', '2');

      const res = await fetch(OCR_URL, {
        method: 'POST',
        headers: {
          apikey: OCR_API_KEY
        },
        body: form
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const parsed = data?.ParsedResults?.[0]?.ParsedText as string | undefined;
      if (parsed && parsed.trim().length > 0) {
        setText(parsed.trim());
      } else {
        setText('No text found');
      }
    } catch (e: any) {
      setError(e?.message ?? 'OCR failed');
    } finally {
      setLoading(false);
    }
  };

  return { text, loading, error, recognizeBase64 };
}

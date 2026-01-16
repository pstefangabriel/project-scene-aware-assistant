import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra || {}) as any;

// Local YOLO server endpoint (YOLOv11) - Start with: cd deploy && python object_detection_server.py
export const OBJECTS_URL: string = extra.OBJECTS_URL ?? 'http://127.0.0.1:8000/detect';
export const OCR_URL: string = extra.OCR_URL ?? 'https://api.ocr.space/parse/image';
export const OCR_API_KEY: string = extra.OCR_API_KEY ?? 'helloworld';
export const SPEECH_LANG: string = extra.SPEECH_LANG ?? 'en-US';
export const HF_API_TOKEN: string = extra.HF_API_TOKEN ?? '';
export const VOICE_STT_MODEL: string = extra.VOICE_STT_MODEL ?? 'distil-whisper/distil-large-v2';
export const VOICE_COMMAND_MODEL: string = extra.VOICE_COMMAND_MODEL ?? 'microsoft/Phi-3-mini-4k-instruct';
// Moondream vision-language model integration (optional)
// Set USE_MOONDREAM=true and provide MOONDREAM_MODEL (defaults to vikhyatk/moondream2 if unset)
export const USE_MOONDREAM: boolean = Boolean(extra.USE_MOONDREAM);
export const MOONDREAM_MODEL: string = extra.MOONDREAM_MODEL || 'vikhyatk/moondream2';

import { useRef, useState } from 'react';
import { Audio } from 'expo-av';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import { Buffer } from 'buffer';
import { HF_API_TOKEN, VOICE_STT_MODEL, VOICE_COMMAND_MODEL } from '../config';

type VoiceMode = 'objects' | 'colors' | 'text';

export interface VoiceTask {
  id: string;
  raw: string;
  mode: VoiceMode;
  targetLabel?: string;
  targetColor?: string;
  targetText?: string;
  message?: string;
  continuous?: boolean;
}

interface VoiceResult {
  transcript: string;
  task?: VoiceTask;
}

export function useVoiceCommand() {
  const recordingRef = useRef<Audio.Recording | null>(null);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState('');

  const startListening = async () => {
    setError(null);
    const permission = await Audio.requestPermissionsAsync();
    if (!permission.granted) {
      setError('Microphone permission denied');
      return;
    }
    await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
    const recording = new Audio.Recording();
    await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
    await recording.startAsync();
    recordingRef.current = recording;
    setListening(true);
  };

  const stopAndProcess = async (): Promise<VoiceResult | null> => {
    if (!recordingRef.current) {
      setListening(false);
      return null;
    }
    
    const recording = recordingRef.current;
    recordingRef.current = null; // Clear reference immediately
    setListening(false);
    
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      if (!uri) {
        setError('No recording file was created');
        return null;
      }
      
      setTranscribing(true);
      try {
        const transcript = await transcribeAudio(uri);
        setLastTranscript(transcript);
        const task = transcript ? await interpretCommand(transcript) : undefined;
        setTranscribing(false);
        return { transcript, task };
      } catch (transcribeError) {
        setTranscribing(false);
        const errorMsg = (transcribeError as Error).message || 'Transcription failed';
        setError(errorMsg);
        console.error('Transcription error:', transcribeError);
        return null;
      }
    } catch (e) {
      setTranscribing(false);
      const errorMsg = (e as Error).message || 'Failed to stop recording';
      setError(errorMsg);
      console.error('Recording stop error:', e);
      return null;
    }
  };

  const reset = () => {
    setError(null);
    setLastTranscript('');
  };

  return {
    listening,
    transcribing,
    error,
    lastTranscript,
    startListening,
    stopAndProcess,
    reset
  };
}

async function transcribeAudio(uri: string): Promise<string> {
  if (!HF_API_TOKEN) throw new Error('Hugging Face token missing');
  
  // Use legacy API to avoid deprecation warning
  const base64 = await FileSystemLegacy.readAsStringAsync(uri, { encoding: 'base64' });
  const bytes = Buffer.from(base64, 'base64');
  
  // Try multiple STT models/endpoints with different formats
  // According to HF docs: can send raw bytes OR base64 in JSON
  const sttConfigs = [
    {
      url: 'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3',
      format: 'raw' as const, // Try raw bytes first
      contentType: 'audio/wav'
    },
    {
      url: 'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3',
      format: 'raw' as const,
      contentType: 'audio/flac'
    },
    {
      url: 'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3',
      format: 'raw' as const,
      contentType: 'audio/mpeg'
    },
    {
      url: 'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3',
      format: 'json' as const, // Fallback to JSON with base64
      contentType: 'application/json'
    },
    {
      url: 'https://router.huggingface.co/hf-inference/models/openai/whisper-medium',
      format: 'raw' as const,
      contentType: 'audio/wav'
    },
    {
      url: 'https://router.huggingface.co/hf-inference/models/openai/whisper-base',
      format: 'raw' as const,
      contentType: 'audio/wav'
    }
  ];
  
  let lastError: Error | null = null;
  
  for (const config of sttConfigs) {
    try {
      console.log(`🎤 [STT] Trying: ${config.url} with ${config.contentType} (${config.format})`);
      
      let body: BodyInit;
      let headers: HeadersInit;
      
      if (config.format === 'raw') {
        // Send raw audio bytes
        body = bytes;
        headers = {
          Authorization: `Bearer ${HF_API_TOKEN}`,
          'Content-Type': config.contentType
        };
      } else {
        // Send base64 in JSON
        body = JSON.stringify({ inputs: base64 });
        headers = {
          Authorization: `Bearer ${HF_API_TOKEN}`,
          'Content-Type': 'application/json'
        };
      }
      
      // Router endpoint doesn't support wait_for_model - use URL without query params
      let res = await fetch(config.url, {
        method: 'POST',
        headers,
        body
      });
      
      // Handle 503 model loading errors with retry
      if (res.status === 503) {
        const errorData = await res.json().catch(() => ({}));
        if (errorData.error && (errorData.error.includes('loading') || errorData.estimated_time)) {
          const waitTime = (errorData.estimated_time || 10) * 1000;
          console.log(`⏳ [STT] Model loading, waiting ${waitTime}ms...`);
          await new Promise(resolve => setTimeout(resolve, Math.min(waitTime, 30000)));
          res = await fetch(config.url, {
            method: 'POST',
            headers,
            body
          });
        }
      }
      
      if (res.ok) {
        const data = await res.json();
        
        // Handle error responses from Hugging Face
        if (data && typeof data === 'object' && data.error) {
          console.warn(`⚠️ [STT] Model returned error:`, data.error);
          lastError = new Error(`STT API error: ${data.error}`);
          continue; // Try next model
        }
        
        // Parse response - HF API returns { text: "..." }
        let transcript = '';
        if (typeof data === 'string') {
          transcript = data;
        } else if (data.text) {
          transcript = data.text;
        } else if (Array.isArray(data) && data[0]?.text) {
          transcript = data[0].text;
        } else if (data.generated_text) {
          transcript = data.generated_text;
        }
        
        if (transcript && transcript.trim()) {
          console.log(`✅ [STT] Success! Transcript:`, transcript);
          return transcript.trim();
        } else {
          console.warn(`⚠️ [STT] Empty transcript from model, response:`, JSON.stringify(data).slice(0, 200));
          lastError = new Error('Empty transcript received');
        }
      } else {
        const errorText = await res.text().catch(() => '');
        console.warn(`⚠️ [STT] Failed with status ${res.status}:`, errorText.slice(0, 200));
        lastError = new Error(`STT error ${res.status}`);
      }
    } catch (error) {
      console.warn(`⚠️ [STT] Request error:`, (error as Error).message);
      lastError = error as Error;
    }
  }
  
  // All models failed
  throw lastError || new Error('All STT models failed');
}

async function interpretCommand(text: string): Promise<VoiceTask | undefined> {
  const cleaned = text.trim();
  if (!cleaned) return undefined;
  if (HF_API_TOKEN) {
    try {
      const prompt = buildCommandPrompt(cleaned);
      
      // Try router endpoint first (no wait_for_model parameter)
      const routerUrl = `https://router.huggingface.co/hf-inference/models/${VOICE_COMMAND_MODEL}`;
      let res = await fetch(routerUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${HF_API_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ inputs: prompt, parameters: { max_new_tokens: 200, temperature: 0.2 } })
      });
      
      // Handle 503 model loading errors with retry
      if (res.status === 503) {
        const errorData = await res.json().catch(() => ({}));
        if (errorData.error && (errorData.error.includes('loading') || errorData.estimated_time)) {
          const waitTime = (errorData.estimated_time || 10) * 1000;
          console.log(`⏳ [VOICE] Command model loading, waiting ${waitTime}ms...`);
          await new Promise(resolve => setTimeout(resolve, Math.min(waitTime, 30000)));
          res = await fetch(routerUrl, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${HF_API_TOKEN}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ inputs: prompt, parameters: { max_new_tokens: 200, temperature: 0.2 } })
          });
        }
      }
      
      if (res.ok) {
        const parsed = await parseJsonResponse(res);
        if (parsed) {
          console.log('✅ [VOICE] Command interpreted successfully');
          return normalizeTask(parsed, cleaned);
        }
      } else {
        const snippet = await safeSnippet(res);
        console.warn('⚠️ [VOICE] Command model error', res.status, snippet);
      }
    } catch (e) {
      console.warn('⚠️ [VOICE] interpretCommand error', (e as Error).message);
    }
  }
  // Fallback heuristics
  console.log('🔄 [VOICE] Using heuristic fallback for command interpretation');
  return heuristicTask(cleaned);
}

function buildCommandPrompt(command: string) {
  return `You convert spoken requests for a camera assistant for blind users into JSON instructions.
Always respond with a MINIMAL JSON object and nothing else.
Fields: mode (objects|colors|text), label, color, text, message, continuous (true|false).
- If the request asks for people, set label to "person".
- If it says "tell me when you see someone in a red jacket" return: {"mode":"objects","label":"person","color":"red","message":"I'll alert you for red jackets","continuous":false}
- If it asks to read text, use mode "text" and set text to the requested phrase or "any".
- If it asks about colors, use mode "colors" and set color.
User request: "${command}"
JSON:`;
}

async function parseJsonResponse(res: Response): Promise<any | null> {
  const body = await res.text();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch (e) {
    console.warn('Failed to parse voice command JSON', (e as Error).message);
    return null;
  }
}

function normalizeTask(json: any, raw: string): VoiceTask {
  const mode = (json.mode as VoiceMode) || inferModeFromJson(json);
  return {
    id: `${Date.now()}`,
    raw,
    mode,
    targetLabel: json.label || undefined,
    targetColor: json.color || undefined,
    targetText: json.text || undefined,
    message: json.message || undefined,
    continuous: Boolean(json.continuous)
  };
}

function inferModeFromJson(json: any): VoiceMode {
  const m = typeof json.mode === 'string' ? json.mode.toLowerCase() : '';
  if (m === 'colors' || m === 'objects' || m === 'text') return m;
  if (json.color) return 'colors';
  if (json.text) return 'text';
  return 'objects';
}

function heuristicTask(raw: string): VoiceTask {
  const lower = raw.toLowerCase();
  const colors = ['red','blue','green','yellow','black','white','orange','purple','pink','brown','gray'];
  const foundColor = colors.find(c => lower.includes(c));
  let mode: VoiceMode = 'objects';
  if (lower.includes('text') || lower.includes('read')) mode = 'text';
  else if (lower.includes('color')) mode = 'colors';
  let label: string | undefined;
  if (mode === 'objects') {
    if (lower.includes('person') || lower.includes('someone')) label = 'person';
    else {
      const match = lower.match(/see (?:a|an|the)?\s*([a-z ]+)/);
      label = match?.[1]?.trim();
    }
  }
  return {
    id: `${Date.now()}`,
    raw,
    mode,
    targetLabel: label,
    targetColor: foundColor,
    message: `Watching for ${foundColor ? foundColor + ' ' : ''}${label || mode}`,
    continuous: false
  };
}

async function safeSnippet(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 180);
  } catch {
    return '';
  }
}
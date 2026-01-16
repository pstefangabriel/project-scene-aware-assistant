import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Speech from 'expo-speech';
import { useObjectDetection } from '../hooks/useObjectDetection';
import { useAverageColor } from '../hooks/useAverageColor';
import { useOcr } from '../hooks/useOcr';
import { DetectionMode } from './Menu';
import { VoiceTask } from '../hooks/useVoiceCommand';

interface Props {
  mode: DetectionMode;
  speakEnabled: boolean;
  voiceTask: VoiceTask | null;
  autoCapture?: boolean;
  onVoiceTaskComplete?: () => void;
}

export const Detector: React.FC<Props> = ({ mode, speakEnabled, voiceTask, autoCapture = false, onVoiceTaskComplete }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [processing, setProcessing] = useState(false);
  const { loading: objLoading, objects, detectBase64, backendMode, setBackendMode, localStatus } = useObjectDetection();
  const { color, loading: colorLoading, computeBase64 } = useAverageColor();
  const { text: ocrText, loading: ocrLoading, error: ocrError, recognizeBase64 } = useOcr();
  const [speakMode, setSpeakMode] = useState<DetectionMode | null>(null);
  const cooldownRef = useRef<number>(0);
  const [lastCommandMatch, setLastCommandMatch] = useState<string>('');

  useEffect(() => {
    if (voiceTask) {
      setLastCommandMatch('');
    }
  }, [voiceTask?.id]);

  useEffect(() => { if (!permission) requestPermission(); }, [permission]);

  const captureAndProcess = useCallback(async () => {
    const now = Date.now();
    if (!cameraRef.current) return;
    if (processing || objLoading || colorLoading || ocrLoading) return;
    if (now - cooldownRef.current < 1200) return; // simple debounce to avoid loops
    setProcessing(true);
    setSpeakMode(mode);
    try {
      try { Speech.stop(); } catch {}
      console.log('📸 [CAPTURE] Starting image capture...');
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.5 });
      if (!photo.base64) throw new Error('No base64 returned');
      console.log('📸 [CAPTURE] Image captured successfully, base64 length:', photo.base64.length);
      
      if (mode === 'objects') {
        console.log('🔍 [OBJECTS] Starting object detection...');
        await detectBase64(photo.base64);
      } else if (mode === 'colors') {
        console.log('🎨 [COLORS] Starting color detection...');
        await computeBase64(photo.base64);
      } else if (mode === 'text') {
        console.log('📝 [TEXT] Starting OCR...');
        await recognizeBase64(photo.base64);
      }
    } catch (e: any) {
      console.error('❌ [ERROR] Capture error:', e.message);
    } finally {
      setProcessing(false);
      cooldownRef.current = Date.now();
    }
  }, [mode, processing, objLoading, colorLoading, ocrLoading, detectBase64, computeBase64, recognizeBase64]);

  useEffect(() => {
    if (!autoCapture || !voiceTask) return;
    captureAndProcess();
    const interval = setInterval(() => {
      captureAndProcess();
    }, 2200);
    return () => clearInterval(interval);
  }, [autoCapture, voiceTask, captureAndProcess]);

  // Speak results once processing has produced output for the active mode
  const speak = useCallback((text: string) => {
    if (!speakEnabled || !text) {
      console.log('🔇 [SPEECH] Skipped - speakEnabled:', speakEnabled, 'text:', text);
      return;
    }
    try {
      console.log('🔊 [SPEECH] Speaking:', text);
      // Use moderate settings that work reliably across platforms
      Speech.speak(text, { 
        language: 'en-US', 
        rate: 0.9,   // Normal rate (0.0-1.0)
        pitch: 1.1  // Slightly higher pitch for clarity (0.5-2.0)
      });
    } catch (error) {
      console.error('❌ [SPEECH] Error speaking:', error);
    }
  }, [speakEnabled]);
  
  // Helper function to speak multiple texts sequentially with delays
  const speakSequence = useCallback((texts: string[]) => {
    if (!speakEnabled || texts.length === 0) return;
    console.log('🔊 [SPEECH] Starting sequence of', texts.length, 'phrases');
    
    texts.forEach((text, index) => {
      // Calculate delay: first phrase immediately, then 2 seconds between each
      const delay = index * 2000;
      
      setTimeout(() => {
        console.log(`🔊 [SPEECH] [${index + 1}/${texts.length}] Speaking:`, text);
        speak(text);
      }, delay);
    });
  }, [speakEnabled, speak]);

  useEffect(() => {
    if (speakMode === 'colors' && !colorLoading && !processing) {
      if (color && color !== 'unknown') speak(`Color ${color}`);
      setSpeakMode(null);
    }
  }, [speakMode, colorLoading, processing, color, speak]);

  useEffect(() => {
    if (speakMode === 'text' && !ocrLoading && !processing) {
      const msg = ocrError ? 'No text detected' : (ocrText || 'No text detected');
      if (msg) speak(msg);
      setSpeakMode(null);
    }
  }, [speakMode, ocrLoading, processing, ocrText, ocrError, speak]);

  useEffect(() => {
    if (speakMode === 'objects' && !objLoading && !processing) {
      console.log('🎯 [OBJECTS] Processing results - objects count:', objects?.length || 0);
      
      if (objects && objects.length > 0) {
        console.log('📦 [OBJECTS] Received objects:', objects.map(o => ({
          label: o.label,
          confidence: Math.round((o.confidence || 0) * 100),
          direction: o.direction
        })));
        
        // Remove duplicates - keep only the highest confidence instance of each label
        const uniqueObjects = new Map<string, typeof objects[0]>();
        objects.forEach(obj => {
          const label = obj.label.toLowerCase();
          const existing = uniqueObjects.get(label);
          if (!existing || (obj.confidence || 0) > (existing.confidence || 0)) {
            uniqueObjects.set(label, obj);
          }
        });
        const deduplicatedObjects = Array.from(uniqueObjects.values());
        
        console.log('📦 [OBJECTS] After deduplication:', deduplicatedObjects.length, 'unique objects');
        
        // Sort objects by confidence (highest first)
        const sortedObjects = [...deduplicatedObjects].sort((a, b) => (b.confidence || 0) - (a.confidence || 0));
        
        // Separate high confidence (>85%) and lower confidence objects
        const highConfidence = sortedObjects.filter(obj => (obj.confidence || 0) > 0.85);
        const lowerConfidence = sortedObjects.filter(obj => (obj.confidence || 0) <= 0.85);
        
        console.log('📊 [OBJECTS] High confidence (>85%):', highConfidence.length);
        console.log('📊 [OBJECTS] Lower confidence (≤85%):', lowerConfidence.length);
        
        // Group objects by direction (only front, left, right now)
        const groupByDirection = (objs: typeof sortedObjects) => {
          const groups: Record<string, typeof objs> = {};
          objs.forEach(obj => {
            const dir = obj.direction || 'front';
            if (!groups[dir]) groups[dir] = [];
            groups[dir].push(obj);
          });
          return groups;
        };
        
        const highConfGroups = groupByDirection(highConfidence);
        const lowerConfGroups = groupByDirection(lowerConfidence);
        
        // Build natural single sentence
        const parts: string[] = [];
        
        // Helper to format object list with proper grammar
        const formatObjects = (objs: typeof sortedObjects): string => {
          if (objs.length === 0) return '';
          
          // Count objects by label
          const counts = new Map<string, number>();
          objs.forEach(obj => {
            const label = obj.label.toLowerCase();
            counts.set(label, (counts.get(label) || 0) + 1);
          });
          
          const items: string[] = [];
          counts.forEach((count, label) => {
            if (count === 1) {
              items.push(`a ${label}`);
            } else {
              // Simple pluralization - just add 's' if not already plural
              const plural = label.endsWith('s') || label.endsWith('x') || label.endsWith('ch') || label.endsWith('sh') 
                ? label 
                : `${label}s`;
              items.push(`${count} ${plural}`);
            }
          });
          
          if (items.length === 0) return '';
          
          // Join with proper grammar
          if (items.length === 1) {
            return items[0];
          } else if (items.length === 2) {
            return `${items[0]} and ${items[1]}`;
          } else {
            return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
          }
        };
        
        // Start with front/center objects (high confidence)
        const frontHigh = highConfGroups['front'] || [];
        if (frontHigh.length > 0) {
          const frontText = formatObjects(frontHigh);
          parts.push(`There is ${frontText} in front of you`);
        }
        
        // Then left objects (high confidence)
        const leftHigh = highConfGroups['left'] || [];
        if (leftHigh.length > 0) {
          const leftText = formatObjects(leftHigh);
          parts.push(`There are also ${leftText} on your left`);
        }
        
        // Then right objects (high confidence)
        const rightHigh = highConfGroups['right'] || [];
        if (rightHigh.length > 0) {
          const rightText = formatObjects(rightHigh);
          parts.push(`There are also ${rightText} on your right`);
        }
        
        // Lower confidence objects
        const frontLow = lowerConfGroups['front'] || [];
        if (frontLow.length > 0) {
          const frontText = formatObjects(frontLow);
          parts.push(`I think there is also ${frontText} in front of you`);
        }
        
        const leftLow = lowerConfGroups['left'] || [];
        if (leftLow.length > 0) {
          const leftText = formatObjects(leftLow);
          parts.push(`I think there are also ${leftText} on your left`);
        }
        
        const rightLow = lowerConfGroups['right'] || [];
        if (rightLow.length > 0) {
          const rightText = formatObjects(rightLow);
          parts.push(`I think there are also ${rightText} on your right`);
        }
        
        const finalPhrase = parts.join('. ') + (parts.length > 0 ? '.' : '');
        console.log('💬 [SPEECH] Generated phrase:', finalPhrase);
        
        if (finalPhrase) {
          speak(finalPhrase);
        } else {
          console.log('💬 [SPEECH] No phrase generated, saying "No objects detected"');
          speak('No objects detected');
        }
      } else {
        console.log('💬 [SPEECH] No objects detected');
        speak('No objects detected');
      }
      setSpeakMode(null);
    }
  }, [speakMode, objLoading, processing, objects, speak, speakSequence]);

    useEffect(() => {
      if (!voiceTask) return;
      if (voiceTask.mode === 'objects' && !objLoading && !processing && objects.length) {
        const targetLabel = voiceTask.targetLabel?.toLowerCase();
        const targetColor = voiceTask.targetColor?.toLowerCase();
        const match = objects.find(o => {
          const labelOk = targetLabel ? o.label.toLowerCase().includes(targetLabel) || targetLabel.includes(o.label.toLowerCase()) : true;
          const colorOk = targetColor ? (o.colorName?.includes(targetColor) ?? false) : true;
          return labelOk && colorOk;
        });
        if (match && lastCommandMatch !== voiceTask.id) {
          // Build response with direction information
          let phrase = voiceTask.message;
          if (!phrase) {
            const objectName = targetLabel || match.label;
            const colorPart = targetColor ? `${targetColor} ` : '';
            const directionPart = match.direction ? ` in the ${match.direction}` : '';
            phrase = `Yes, I see a ${colorPart}${objectName}${directionPart}`;
          } else if (match.direction) {
            // Add direction to custom message if available
            phrase = `${phrase}, in the ${match.direction}`;
          }
          speak(phrase);
          setLastCommandMatch(voiceTask.id);
          onVoiceTaskComplete?.();
        }
      }

      if (voiceTask.mode === 'colors' && !colorLoading && color && color !== 'unknown' && lastCommandMatch !== voiceTask.id) {
        const targetColor = voiceTask.targetColor?.toLowerCase();
        if (!targetColor || color.includes(targetColor)) {
          speak(voiceTask.message || `I see ${color}`);
          setLastCommandMatch(voiceTask.id);
          onVoiceTaskComplete?.();
        }
      }

      if (voiceTask.mode === 'text' && !ocrLoading && !processing && lastCommandMatch !== voiceTask.id) {
        const targetText = voiceTask.targetText?.toLowerCase();
        const present = targetText ? ocrText?.toLowerCase().includes(targetText) : Boolean(ocrText);
        if (present) {
          speak(voiceTask.message || (ocrText || 'Text detected'));
          setLastCommandMatch(voiceTask.id);
          onVoiceTaskComplete?.();
        }
      }
    }, [voiceTask, objLoading, processing, objects, colorLoading, color, ocrLoading, ocrText, speakEnabled, lastCommandMatch, onVoiceTaskComplete, speak]);

  if (!permission?.granted) {
    return <Text style={styles.info}>Camera permission required.</Text>;
  }

  return (
    <View style={styles.container}>
      <CameraView style={styles.camera} facing="back" ref={cameraRef} />
      
      {/* Backend Mode Switcher - Only show for object detection mode */}
      {mode === 'objects' && (
        <View style={styles.modeControl}>
          <Text style={styles.modeLabel}>Backend:</Text>
          <TouchableOpacity 
            style={[styles.modeButton, backendMode === 'local' && styles.modeButtonActive]}
            onPress={() => setBackendMode('local')}
          >
            <Text style={[styles.modeButtonText, backendMode === 'local' && styles.modeButtonTextActive]}>
              Local
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.modeButton, backendMode === 'remote' && styles.modeButtonActive]}
            onPress={() => setBackendMode('remote')}
          >
            <Text style={[styles.modeButtonText, backendMode === 'remote' && styles.modeButtonTextActive]}>
              Remote
            </Text>
          </TouchableOpacity>
          
          {/* Status indicator */}
          {backendMode === 'local' && localStatus && (
            <Text style={[styles.statusText, 
              localStatus === 'available' && styles.statusAvailable,
              localStatus === 'unavailable' && styles.statusUnavailable,
              localStatus === 'fallback' && styles.statusFallback
            ]}>
              {localStatus === 'available' && '✅ Local OK'}
              {localStatus === 'unavailable' && '❌ Local unavailable - using remote'}
              {localStatus === 'fallback' && '⚠️ Local error - using remote'}
            </Text>
          )}
        </View>
      )}

      <TouchableOpacity style={styles.capture} onPress={captureAndProcess}>
        <Text style={styles.captureText}>{processing ? 'Processing...' : 'Capture'}</Text>
      </TouchableOpacity>
      {objLoading && mode === 'objects' && <ActivityIndicator style={{ marginTop: 8 }} />}
      {colorLoading && mode === 'colors' && <ActivityIndicator style={{ marginTop: 8 }} />}
      {ocrLoading && mode === 'text' && <ActivityIndicator style={{ marginTop: 8 }} />}
      <ScrollView style={styles.results}>
        {mode === 'objects' && objects.map((o, i) => (
          <Text key={i} style={styles.result}>{o.label} ({(o.confidence * 100).toFixed(1)}%)</Text>
        ))}
        {mode === 'colors' && <Text style={styles.result}>Average Color: {color}</Text>}
        {mode === 'text' && (
          <Text style={styles.result}>{ocrError ? `Error: ${ocrError}` : (ocrText || 'No text yet')}</Text>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 3 },
  modeControl: {
    backgroundColor: '#222',
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center'
  },
  modeLabel: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    marginRight: 8
  },
  modeButton: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 4,
    backgroundColor: '#444',
    borderWidth: 1,
    borderColor: '#666',
    marginHorizontal: 4
  },
  modeButtonActive: {
    backgroundColor: '#2196F3',
    borderColor: '#1976D2'
  },
  modeButtonText: {
    color: '#999',
    fontSize: 11,
    fontWeight: '600'
  },
  modeButtonTextActive: {
    color: '#fff'
  },
  statusText: {
    fontSize: 10,
    fontWeight: '500',
    marginLeft: 8,
    maxWidth: 150
  },
  statusAvailable: {
    color: '#4CAF50'
  },
  statusUnavailable: {
    color: '#FF9800'
  },
  statusFallback: {
    color: '#FF9800'
  },
  capture: { backgroundColor: '#111', padding: 16 },
  captureText: { color: '#fff', textAlign: 'center', fontWeight: '600' },
  results: { flex: 2, padding: 12 },
  result: { color: '#222', backgroundColor: '#eee', padding: 8, borderRadius: 6, marginBottom: 6 },
  info: { padding: 20 }
});

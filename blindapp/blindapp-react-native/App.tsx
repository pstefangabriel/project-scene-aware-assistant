import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Detector } from './src/components/Detector';
import type { DetectionMode } from './src/components/Menu';
import { Audio, InterruptionModeIOS } from 'expo-av';
import { useVoiceCommand, VoiceTask } from './src/hooks/useVoiceCommand';

const modes: DetectionMode[] = ['objects', 'text', 'colors'];

export default function App() {
  const [index, setIndex] = useState(0);
  const mode = useMemo(() => modes[index], [index]);
  const [speakEnabled, setSpeakEnabled] = useState(true);
  const [voiceTask, setVoiceTask] = useState<VoiceTask | null>(null);
  const { listening, transcribing, error: voiceError, lastTranscript, startListening, stopAndProcess } = useVoiceCommand();

  const prev = () => setIndex(i => (i - 1 + modes.length) % modes.length);
  const next = () => setIndex(i => (i + 1) % modes.length);

  useEffect(() => {
    // Ensure TTS plays even with the iOS silent switch on
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      interruptionModeIOS: InterruptionModeIOS.DuckOthers
    }).catch(() => {});
  }, []);

  const handleMicPress = async () => {
    if (listening) {
      const result = await stopAndProcess();
      if (result?.task) {
        setVoiceTask(result.task);
        const nextIndex = modes.indexOf(result.task.mode as DetectionMode);
        if (nextIndex >= 0) setIndex(nextIndex);
      }
    } else {
      await startListening();
    }
  };

  const voiceStatus = listening
    ? 'Listening...'
    : transcribing
      ? 'Transcribing your request...'
      : voiceTask
        ? voiceTask.message || `Watching for ${voiceTask.targetColor ? `${voiceTask.targetColor} ` : ''}${voiceTask.targetLabel || voiceTask.mode}`
        : lastTranscript;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Detector
          mode={mode}
          speakEnabled={speakEnabled}
          voiceTask={voiceTask}
          autoCapture={Boolean(voiceTask)}
          onVoiceTaskComplete={() => setVoiceTask(prev => (prev && prev.continuous ? prev : null))}
        />
        {!!voiceStatus && (
          <View style={styles.voiceStatus}>
            <Text style={styles.voiceStatusText}>{voiceStatus}</Text>
            {voiceError ? <Text style={styles.voiceError}>Voice error: {voiceError}</Text> : null}
          </View>
        )}
        <View style={styles.bottomBar}>
          <TouchableOpacity onPress={prev} style={styles.arrow} accessibilityLabel="Previous mode">
            <Text style={styles.arrowText}>◀</Text>
          </TouchableOpacity>
          <View style={styles.modeLabelWrap}>
            <Text style={styles.modeLabel}>{mode.toUpperCase()}</Text>
          </View>
          <TouchableOpacity onPress={next} style={styles.arrow} accessibilityLabel="Next mode">
            <Text style={styles.arrowText}>▶</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setSpeakEnabled(v => !v)} style={styles.voice}
            accessibilityLabel="Toggle voice">
            <Text style={styles.voiceText}>{speakEnabled ? '🔊' : '🔇'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleMicPress} style={[styles.voice, listening && styles.micActive]} accessibilityLabel="Voice command">
            <Text style={styles.voiceText}>{listening ? '⏹' : '🎙️'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fafafa' },
  container: { flex: 1 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(0,0,0,0.45)'
  },
  arrow: { padding: 20 },
  arrowText: { fontSize: 56, color: '#fff', fontWeight: '800' },
  modeLabelWrap: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.35)' },
  modeLabel: { color: '#fff', fontWeight: '700', letterSpacing: 1 },
  voice: { paddingHorizontal: 12, paddingVertical: 8 },
  voiceText: { fontSize: 24 },
  micActive: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 6 },
  voiceStatus: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 90,
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: 12,
    borderRadius: 10
  },
  voiceStatusText: { color: '#fff', fontSize: 14 },
  voiceError: { color: '#ffb3b3', marginTop: 4, fontSize: 12 }
});

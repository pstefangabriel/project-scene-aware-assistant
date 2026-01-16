import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export type DetectionMode = 'objects' | 'text' | 'colors';

interface Props {
  current: DetectionMode | null;
  onSelect: (m: DetectionMode) => void;
}

const modes: DetectionMode[] = ['objects', 'text', 'colors'];

export const Menu: React.FC<Props> = ({ current, onSelect }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Select Detection Mode</Text>
      {modes.map(m => (
        <TouchableOpacity
          key={m}
          style={[styles.button, current === m && styles.active]}
          onPress={() => onSelect(m)}
        >
          <Text style={styles.buttonText}>{m.toUpperCase()}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 12 },
  button: { backgroundColor: '#222', padding: 14, borderRadius: 8, marginBottom: 10 },
  active: { backgroundColor: '#555' },
  buttonText: { color: '#fff', textAlign: 'center', fontWeight: '500' }
});

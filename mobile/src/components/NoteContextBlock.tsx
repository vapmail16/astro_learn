import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

type Props = {
  topicName: string | null;
  noteTitle: string;
  notePreview: string | null;
};

export function NoteContextBlock({ topicName, noteTitle, notePreview }: Props) {
  return (
    <View style={styles.wrap} testID="note-context">
      {topicName ? <Text style={styles.topic}>{topicName}</Text> : null}
      <Text style={styles.noteTitle}>{noteTitle}</Text>
      {notePreview ? <Text style={styles.preview}>{notePreview}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  topic: {
    fontSize: 13,
    fontWeight: '600',
    color: '#007AFF',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
    marginBottom: 8,
  },
  preview: {
    fontSize: 14,
    color: '#555',
    lineHeight: 21,
  },
});

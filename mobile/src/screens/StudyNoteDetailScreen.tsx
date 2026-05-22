import React, { useEffect, useState, useLayoutEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { apiClient } from '../api/client';
import { NoteBlocksViewer } from '../components/NoteBlocksViewer';
import { parseStudyNoteBlocks } from '../utils/studyNoteBlocks';

type Props = NativeStackScreenProps<RootStackParamList, 'StudyNoteDetail'>;

export function StudyNoteDetailScreen({ navigation, route }: Props) {
  const { noteId } = route.params;
  const [title, setTitle] = useState<string>('Note');
  const [blocks, setBlocks] = useState(parseStudyNoteBlocks([]));
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const res = await apiClient.getStudyNote(noteId);
        if (!cancelled) {
          setTitle(res.note.title);
          setBlocks(parseStudyNoteBlocks(res.note.blocks));
        }
      } catch (error) {
        if (!cancelled) {
          Alert.alert('Error', error instanceof Error ? error.message : 'Could not load note');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [noteId]);

  if (loading) {
    return (
      <View style={styles.centered} testID="study-note-detail-loading">
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.inner}
      testID="study-note-detail"
    >
      {blocks.length === 0 ? (
        <Text style={styles.empty}>This note has no readable blocks yet.</Text>
      ) : (
        <NoteBlocksViewer blocks={blocks} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  inner: {
    padding: 20,
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  empty: {
    fontSize: 15,
    color: '#666',
    lineHeight: 22,
  },
});

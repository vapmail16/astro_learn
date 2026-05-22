import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { apiClient } from '../api/client';
import type { NoteSummary } from '../types/api';
import { messageWithNetworkHints } from '../utils/apiErrorHint';
import { confirmDestructiveAsync } from '../utils/confirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminTopicNotes'>;

export function AdminTopicNotesScreen({ navigation, route }: Props) {
  const { topicId, topicName } = route.params;
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.listNotesForTopic(topicId);
      setNotes(res.notes);
    } catch (e) {
      Alert.alert('Could not load notes', messageWithNetworkHints(e));
    } finally {
      setLoading(false);
    }
  }, [topicId]);

  useEffect(() => {
    navigation.setOptions({ title: topicName });
    void load();
  }, [navigation, topicName, load]);

  const handleNewNote = () => {
    navigation.navigate('AdminNoteEditor', {
      topicId,
      topicName,
    });
  };

  const handleOpenNote = (noteId: string) => {
    navigation.navigate('AdminNoteEditor', {
      topicId,
      topicName,
      noteId,
    });
  };

  const confirmDeleteNote = async (n: NoteSummary) => {
    const preview = n.title.slice(0, 80);
    const ok = await confirmDestructiveAsync(
      'Delete note?',
      `“${preview}” will be soft-deleted on the server.`
    );
    if (!ok) return;
    try {
      await apiClient.deleteNote(n.id);
      await load();
    } catch (e) {
      Alert.alert('Delete failed', messageWithNetworkHints(e));
    }
  };

  if (loading) {
    return (
      <View style={styles.centered} testID="admin-topic-notes-loading">
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="admin-topic-notes-screen">
      <TouchableOpacity style={styles.primaryBtn} onPress={handleNewNote} testID="admin-new-note">
        <Text style={styles.primaryBtnText}>New note</Text>
      </TouchableOpacity>
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.cardMain}
              onPress={() => handleOpenNote(item.id)}
              testID={`admin-note-open-${item.id}`}
            >
              <Text style={styles.rowTitle} numberOfLines={3}>
                {item.title}
              </Text>
              <Text style={styles.meta}>order {item.sortOrder}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => void confirmDeleteNote(item)}
              style={styles.delBtn}
              testID={`admin-note-del-${item.id}`}
            >
              <Text style={styles.delete}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.empty}>No notes in this topic yet. Tap “New note”.</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  primaryBtn: {
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 16,
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  card: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
  },
  cardMain: { flexGrow: 1, flexShrink: 1, minWidth: 0, marginRight: 10 },
  rowTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#222',
    flexShrink: 1,
  },
  meta: { fontSize: 13, color: '#888', marginTop: 4 },
  delBtn: {
    flexGrow: 0,
    flexShrink: 0,
    minWidth: 76,
    paddingLeft: 4,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  delete: { color: '#FF3B30', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#888', marginTop: 24 },
});

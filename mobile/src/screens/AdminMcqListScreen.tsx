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
import type { McqAdminDetail } from '../types/api';
import { messageWithNetworkHints } from '../utils/apiErrorHint';
import { confirmDestructiveAsync } from '../utils/confirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminMcqList'>;

export function AdminMcqListScreen({ navigation, route }: Props) {
  const { noteId, noteTitle } = route.params;
  const [mcqs, setMcqs] = useState<McqAdminDetail[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.listMcqsForNote(noteId);
      setMcqs(res.mcqs);
    } catch (e) {
      Alert.alert('Could not load MCQs', messageWithNetworkHints(e));
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    navigation.setOptions({ title: `MCQs — ${noteTitle}` });
    void load();
  }, [navigation, noteTitle, load]);

  const onNew = () => {
    navigation.navigate('AdminMcqEditor', { noteId, noteTitle });
  };

  const onEdit = (mcqId: string) => {
    navigation.navigate('AdminMcqEditor', { noteId, noteTitle, mcqId });
  };

  const confirmDeleteMcq = async (m: McqAdminDetail) => {
    const ok = await confirmDestructiveAsync('Delete MCQ?', m.stem.slice(0, 80));
    if (!ok) return;
    try {
      await apiClient.deleteMcq(m.id);
      await load();
    } catch (e) {
      Alert.alert('Delete failed', messageWithNetworkHints(e));
    }
  };

  if (loading) {
    return (
      <View style={styles.centered} testID="admin-mcq-list-loading">
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="admin-mcq-list">
      <TouchableOpacity style={styles.primaryBtn} onPress={onNew} testID="admin-mcq-new">
        <Text style={styles.primaryBtnText}>New MCQ</Text>
      </TouchableOpacity>
      <FlatList
        data={mcqs}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.cardMain}
              onPress={() => onEdit(item.id)}
              testID={`admin-mcq-row-${item.id}`}
            >
              <Text style={styles.stem} numberOfLines={2}>
                {item.stem}
              </Text>
              <Text style={styles.meta}>
                {item.status} · correct: {item.correctIndex}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => void confirmDeleteMcq(item)} testID={`admin-mcq-del-${item.id}`} style={styles.delBtn}>
              <Text style={styles.delete}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No MCQs yet. Create one for practice mode.</Text>}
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
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardMain: { flex: 1, marginRight: 8 },
  stem: { fontSize: 15, fontWeight: '500', color: '#222' },
  meta: { fontSize: 12, color: '#888', marginTop: 4 },
  delBtn: { flexShrink: 0 },
  delete: { color: '#FF3B30', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#888', marginTop: 24 },
});

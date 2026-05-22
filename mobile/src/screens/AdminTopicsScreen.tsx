import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { apiClient } from '../api/client';
import type { TopicSummary } from '../types/api';
import { messageWithNetworkHints } from '../utils/apiErrorHint';
import { confirmDestructiveAsync } from '../utils/confirmDialog';
import { shouldShowCurriculumTopicInUi } from '../utils/topicVisibility';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminTopics'>;

export function AdminTopicsScreen({ navigation }: Props) {
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiClient.listTopics();
      setTopics(res.topics.filter((topic) => shouldShowCurriculumTopicInUi(topic.name)));
    } catch (e) {
      Alert.alert('Could not load topics', messageWithNetworkHints(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const duplicatedNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of topics) {
      counts.set(t.name, (counts.get(t.name) ?? 0) + 1);
    }
    const dup = new Set<string>();
    for (const [name, n] of counts) {
      if (n > 1) dup.add(name);
    }
    return dup;
  }, [topics]);

  const handleCreate = async () => {
    const name = newTopicName.trim();
    if (!name) {
      Alert.alert('Topic name', 'Enter a name for the new topic.');
      return;
    }
    const normalizedName = name.replace(/\s+/g, ' ').toLocaleLowerCase();
    const alreadyExists = topics.some(
      (topic) => topic.name.replace(/\s+/g, ' ').toLocaleLowerCase() === normalizedName
    );
    if (alreadyExists) {
      Alert.alert('Topic exists', 'A topic with this name already exists.');
      return;
    }
    setCreating(true);
    try {
      await apiClient.createTopic({ name: name.replace(/\s+/g, ' ') });
      setNewTopicName('');
      await load();
    } catch (e) {
      Alert.alert('Create failed', messageWithNetworkHints(e));
    } finally {
      setCreating(false);
    }
  };

  const confirmDeleteTopic = async (t: TopicSummary) => {
    const preview = t.name.slice(0, 80);
    const ok = await confirmDestructiveAsync(
      'Delete entire topic?',
      `“${preview}” and all its notes & MCQs will be permanently removed on the server. This cannot be undone.`
    );
    if (!ok) return;
    try {
      await apiClient.deleteTopic(t.id);
      setTopics((prev) => prev.filter((x) => x.id !== t.id));
      await load();
    } catch (e) {
      Alert.alert('Delete failed', messageWithNetworkHints(e));
    }
  };

  if (loading) {
    return (
      <View style={styles.centered} testID="admin-topics-loading">
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="admin-topics-screen">
      <Text style={styles.help}>
        Select a topic to edit its notes and MCQs, or create a new topic below.
      </Text>
      <View style={styles.createRow}>
        <TextInput
          style={styles.input}
          placeholder="New topic name"
          value={newTopicName}
          onChangeText={setNewTopicName}
          editable={!creating}
          testID="admin-new-topic-input"
        />
        <TouchableOpacity
          style={[styles.createBtn, creating && styles.btnDisabled]}
          onPress={() => void handleCreate()}
          disabled={creating}
          testID="admin-create-topic"
        >
          <Text style={styles.createBtnText}>{creating ? '…' : 'Add'}</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={topics}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.cardMain}
              onPress={() =>
                navigation.navigate('AdminTopicNotes', {
                  topicId: item.id,
                  topicName: item.name,
                })
              }
              testID={`admin-topic-open-${item.id}`}
            >
              <Text style={styles.rowTitle} numberOfLines={3}>
                {item.name}
              </Text>
              <Text style={styles.meta}>Tap row to edit notes</Text>
              {duplicatedNames.has(item.name) ? (
                <Text style={styles.idHint} testID={`admin-topic-id-hint-${item.id}`}>
                  id {item.id.slice(0, 8)}…
                </Text>
              ) : null}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.delBtn}
              onPress={() => void confirmDeleteTopic(item)}
              testID={`admin-topic-del-${item.id}`}
            >
              <Text style={styles.delete}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No topics yet. Add one above.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  help: { fontSize: 14, color: '#555', marginBottom: 12 },
  createRow: { flexDirection: 'row', marginBottom: 16, alignItems: 'center' },
  input: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
  },
  createBtn: {
    flexShrink: 0,
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  btnDisabled: { opacity: 0.6 },
  createBtnText: { color: '#fff', fontWeight: '600' },
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  cardMain: { flexGrow: 1, flexShrink: 1, minWidth: 0, marginRight: 10 },
  rowTitle: {
    fontSize: 17,
    fontWeight: '500',
    color: '#222',
    flexShrink: 1,
  },
  meta: { fontSize: 12, color: '#888', marginTop: 4 },
  idHint: { fontSize: 11, color: '#aaa', marginTop: 2 },
  delBtn: {
    flexGrow: 0,
    flexShrink: 0,
    minWidth: 76,
    paddingVertical: 8,
    paddingLeft: 4,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  delete: { color: '#FF3B30', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#888', marginTop: 24 },
});

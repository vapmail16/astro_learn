import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Alert,
  type ListRenderItemInfo,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import type { NoteSummary } from '../types/api';
import { apiClient } from '../api/client';

type Props = NativeStackScreenProps<RootStackParamList, 'StudyNotesList'>;

export function StudyNotesListScreen({ navigation, route }: Props) {
  const { topicId } = route.params;
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.listNotesForTopic(topicId);
      setNotes(res.notes);
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Could not load notes');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [topicId]);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    void load();
  };

  if (loading) {
    return (
      <View style={styles.centered} testID="study-notes-list-loading">
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="study-notes-list">
      <FlatList<NoteSummary>
        testID="study-notes-list-flatlist"
        data={notes}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            testID="study-notes-list-refresh"
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No notes in this topic yet.</Text>
        }
        renderItem={({ item }: ListRenderItemInfo<NoteSummary>) => (
          <TouchableOpacity
            style={styles.row}
            testID={`study-notes-note-${item.id}`}
            onPress={() =>
              navigation.navigate('StudyNoteDetail', {
                noteId: item.id,
              })
            }
          >
            <Text style={styles.rowTitle}>{item.title}</Text>
            <Text style={styles.rowChevron}>›</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingVertical: 18,
    paddingHorizontal: 20,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8e8e8',
  },
  rowTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#222',
    flex: 1,
  },
  rowChevron: {
    fontSize: 22,
    color: '#007AFF',
    marginLeft: 8,
  },
  empty: {
    textAlign: 'center',
    marginTop: 48,
    paddingHorizontal: 24,
    fontSize: 15,
    color: '#666',
  },
});

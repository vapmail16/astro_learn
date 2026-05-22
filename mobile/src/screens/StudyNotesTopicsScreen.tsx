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
import type { TopicSummary } from '../types/api';
import { apiClient } from '../api/client';
import { shouldShowCurriculumTopicInUi } from '../utils/topicVisibility';

type Props = NativeStackScreenProps<RootStackParamList, 'StudyNotesTopics'>;

export function StudyNotesTopicsScreen({ navigation }: Props) {
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.listTopics();
      setTopics(res.topics.filter((topic) => shouldShowCurriculumTopicInUi(topic.name)));
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Could not load topics');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    void load();
  };

  if (loading) {
    return (
      <View style={styles.centered} testID="study-notes-topics-loading">
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="study-notes-topics">
      <FlatList<TopicSummary>
        testID="study-notes-topics-flatlist"
        data={topics}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl
            testID="study-notes-topics-refresh"
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No topics yet. Ask your instructor to add curriculum.</Text>
        }
        renderItem={({ item }: ListRenderItemInfo<TopicSummary>) => (
          <TouchableOpacity
            style={styles.row}
            testID={`study-notes-topic-${item.id}`}
            onPress={() =>
              navigation.navigate('StudyNotesList', {
                topicId: item.id,
                topicName: item.name,
              })
            }
          >
            <Text style={styles.rowTitle}>{item.name}</Text>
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
    lineHeight: 22,
  },
});

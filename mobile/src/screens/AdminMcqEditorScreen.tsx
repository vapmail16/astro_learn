import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { apiClient } from '../api/client';
import type { McqStatus } from '../types/api';
import { messageWithNetworkHints } from '../utils/apiErrorHint';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminMcqEditor'>;

const LABELS = ['A', 'B', 'C', 'D'] as const;

export function AdminMcqEditorScreen({ navigation, route }: Props) {
  const { noteId, noteTitle, mcqId } = route.params;
  const [stem, setStem] = useState('');
  const [opts, setOpts] = useState(['', '', '', '']);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [status, setStatus] = useState<McqStatus>('draft');
  const [loading, setLoading] = useState(Boolean(mcqId));
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!mcqId) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiClient.listMcqsForNote(noteId);
      const m = res.mcqs.find((x) => x.id === mcqId);
      if (!m) {
        Alert.alert('Not found', 'This MCQ could not be loaded.');
        navigation.goBack();
        return;
      }
      setStem(m.stem);
      setOpts([...m.options]);
      setCorrectIndex(m.correctIndex);
      setExplanation(m.explanation ?? '');
      setStatus(m.status);
    } catch (e) {
      Alert.alert('Load failed', messageWithNetworkHints(e));
    } finally {
      setLoading(false);
    }
  }, [mcqId, noteId, navigation]);

  useEffect(() => {
    navigation.setOptions({ title: mcqId ? 'Edit MCQ' : 'New MCQ' });
    void load();
  }, [navigation, mcqId, load]);

  const save = async () => {
    const s = stem.trim();
    if (!s) {
      Alert.alert('Stem', 'Enter the question text.');
      return;
    }
    const options = opts.map((o) => o.trim());
    if (options.some((o) => !o)) {
      Alert.alert('Options', 'Fill in all four options.');
      return;
    }
    setSaving(true);
    try {
      const tuple = options as [string, string, string, string];
      if (mcqId) {
        await apiClient.updateMcq(mcqId, {
          stem: s,
          options: tuple,
          correctIndex,
          explanation: explanation.trim() || undefined,
          status,
        });
        Alert.alert('Saved', 'MCQ updated.');
      } else {
        await apiClient.createMcq(noteId, {
          stem: s,
          options: tuple,
          correctIndex,
          explanation: explanation.trim() || undefined,
          status,
        });
        Alert.alert('Saved', 'MCQ created.');
      }
      navigation.goBack();
    } catch (e) {
      Alert.alert('Save failed', messageWithNetworkHints(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered} testID="admin-mcq-editor-loading">
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.inner} testID="admin-mcq-editor">
      <Text style={styles.hint}>Note: {noteTitle}</Text>
      <Text style={styles.label}>Question</Text>
      <TextInput
        style={styles.stem}
        multiline
        value={stem}
        onChangeText={setStem}
        placeholder="Stem"
        testID="admin-mcq-stem"
      />
      {LABELS.map((label, i) => (
        <View key={label} style={styles.optRow}>
          <Text style={styles.optLabel}>{label}.</Text>
          <TextInput
            style={styles.optInput}
            value={opts[i]}
            onChangeText={(v) =>
              setOpts((prev) => {
                const next = [...prev];
                next[i] = v;
                return next;
              })
            }
            placeholder={`Option ${label}`}
            testID={`admin-mcq-opt-${i}`}
          />
        </View>
      ))}
      <Text style={styles.label}>Correct answer</Text>
      <View style={styles.correctRow} testID="admin-mcq-correct-row">
        {LABELS.map((_, i) => (
          <TouchableOpacity
            key={i}
            style={[styles.pick, correctIndex === i && styles.pickOn]}
            onPress={() => setCorrectIndex(i)}
            testID={`admin-mcq-correct-${i}`}
          >
            <Text style={[styles.pickText, correctIndex === i && styles.pickTextOn]}>{LABELS[i]}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.label}>Explanation (optional)</Text>
      <TextInput
        style={styles.explain}
        multiline
        value={explanation}
        onChangeText={setExplanation}
        placeholder="Shown after submit in practice"
        testID="admin-mcq-explanation"
      />
      <Text style={styles.label}>Status</Text>
      <View style={styles.statusRow}>
        <TouchableOpacity
          style={[styles.statusBtn, status === 'draft' && styles.statusOn]}
          onPress={() => setStatus('draft')}
          testID="admin-mcq-status-draft"
        >
          <Text style={styles.statusTxt}>draft</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.statusBtn, status === 'published' && styles.statusOn]}
          onPress={() => setStatus('published')}
          testID="admin-mcq-status-published"
        >
          <Text style={styles.statusTxt}>published</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        style={[styles.save, saving && styles.saveDisabled]}
        disabled={saving}
        onPress={() => void save()}
        testID="admin-mcq-save"
      >
        <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save MCQ'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#f5f5f5' },
  inner: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  hint: { fontSize: 13, color: '#666', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6, marginTop: 8 },
  stem: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    minHeight: 72,
    backgroundColor: '#fff',
    textAlignVertical: 'top',
  },
  optRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  optLabel: { width: 24, fontWeight: '700', color: '#007AFF', marginRight: 8 },
  optInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#fff',
  },
  correctRow: { flexDirection: 'row', marginBottom: 8 },
  pick: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fff',
    marginRight: 8,
  },
  pickOn: { backgroundColor: '#007AFF', borderColor: '#007AFF' },
  pickText: { fontWeight: '600', color: '#007AFF' },
  pickTextOn: { color: '#fff' },
  explain: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    minHeight: 64,
    backgroundColor: '#fff',
    textAlignVertical: 'top',
  },
  statusRow: { flexDirection: 'row' },
  statusBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    backgroundColor: '#fff',
    marginRight: 8,
  },
  statusOn: { borderColor: '#007AFF', backgroundColor: '#e8f4ff' },
  statusTxt: { fontWeight: '600' },
  save: {
    marginTop: 20,
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveDisabled: { opacity: 0.6 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});

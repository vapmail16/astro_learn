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
import * as ImagePicker from 'expo-image-picker';
import { randomUUID } from 'expo-crypto';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { apiClient } from '../api/client';
import type { StudyNoteBlock } from '../types/api';
import { parseStudyNoteBlocks } from '../utils/studyNoteBlocks';
import { messageWithNetworkHints } from '../utils/apiErrorHint';
import { confirmDestructiveAsync } from '../utils/confirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminNoteEditor'>;

function initialBlocksForNewNote(): StudyNoteBlock[] {
  return [{ id: randomUUID(), type: 'paragraph', text: '' }];
}

export function AdminNoteEditorScreen({ navigation, route }: Props) {
  const { topicId, topicName, noteId: routeNoteId } = route.params;
  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState<StudyNoteBlock[]>(initialBlocksForNewNote);
  const [sortOrder, setSortOrder] = useState(0);
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(routeNoteId);
  const [loading, setLoading] = useState(Boolean(routeNoteId));
  const [saving, setSaving] = useState(false);

  const effectiveNoteId = savedNoteId ?? routeNoteId;

  const load = useCallback(async () => {
    if (!routeNoteId) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiClient.getStudyNote(routeNoteId);
      setTitle(res.note.title);
      const parsed = parseStudyNoteBlocks(res.note.blocks);
      setBlocks(parsed.length > 0 ? parsed : initialBlocksForNewNote());
      setSortOrder(res.note.sortOrder);
      setSavedNoteId(res.note.id);
    } catch (e) {
      Alert.alert('Could not load note', messageWithNetworkHints(e));
    } finally {
      setLoading(false);
    }
  }, [routeNoteId]);

  useEffect(() => {
    navigation.setOptions({ title: routeNoteId ? 'Edit note' : 'New note' });
    void load();
  }, [navigation, routeNoteId, load]);

  const addParagraph = () => {
    setBlocks((prev) => [...prev, { id: randomUUID(), type: 'paragraph', text: '' }]);
  };

  const addImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission', 'Photo library access is needed to attach images.');
        return;
      }
      const pick = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.9,
      });
      if (pick.canceled || !pick.assets?.[0]) {
        return;
      }
      const asset = pick.assets[0];
      const up = await apiClient.uploadFile({
        uri: asset.uri,
        name: asset.fileName ?? 'image.jpg',
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
      setBlocks((prev) => [
        ...prev,
        {
          id: randomUUID(),
          type: 'image',
          uploadId: up.upload.id,
          caption: '',
        },
      ]);
    } catch (e) {
      Alert.alert('Image', messageWithNetworkHints(e));
    }
  };

  const updateParagraphText = (id: string, text: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id && b.type === 'paragraph' ? { ...b, text } : b))
    );
  };

  const updateImageCaption = (id: string, caption: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id && b.type === 'image' ? { ...b, caption } : b))
    );
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleSave = async () => {
    const t = title.trim();
    if (!t) {
      Alert.alert('Title', 'Enter a note title.');
      return;
    }
    setSaving(true);
    try {
      if (effectiveNoteId) {
        await apiClient.updateNote(effectiveNoteId, {
          title: t,
          blocks,
          sortOrder,
        });
        Alert.alert('Saved', 'Note updated.');
      } else {
        const res = await apiClient.createNote(topicId, {
          title: t,
          blocks,
          sortOrder,
        });
        setSavedNoteId(res.note.id);
        navigation.navigate('AdminNoteEditor', {
          topicId,
          topicName,
          noteId: res.note.id,
        });
        Alert.alert('Saved', 'Note created. You can add MCQs or more blocks.');
      }
    } catch (e) {
      Alert.alert('Save failed', messageWithNetworkHints(e));
    } finally {
      setSaving(false);
    }
  };

  const runDeleteNote = async () => {
    if (!effectiveNoteId) return;
    const ok = await confirmDestructiveAsync(
      'Delete note?',
      'This soft-deletes the note on the server. Related MCQs follow server rules.'
    );
    if (!ok) return;
    try {
      await apiClient.deleteNote(effectiveNoteId);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Delete failed', messageWithNetworkHints(e));
    }
  };

  const goMcqs = () => {
    if (!effectiveNoteId) {
      Alert.alert('Save first', 'Save the note once so it has an id before editing MCQs.');
      return;
    }
    navigation.navigate('AdminMcqList', {
      noteId: effectiveNoteId,
      noteTitle: title.trim() || 'Note',
    });
  };

  if (loading) {
    return (
      <View style={styles.centered} testID="admin-note-editor-loading">
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.inner} testID="admin-note-editor">
      <Text style={styles.label}>Topic: {topicName}</Text>
      <Text style={styles.label}>Title</Text>
      <TextInput
        style={styles.titleInput}
        value={title}
        onChangeText={setTitle}
        placeholder="Note title"
        testID="admin-note-title"
      />
      <Text style={styles.label}>Sort order</Text>
      <TextInput
        style={styles.sortInput}
        value={String(sortOrder)}
        onChangeText={(x) => setSortOrder(Number.parseInt(x.replace(/[^\d]/g, ''), 10) || 0)}
        keyboardType="number-pad"
        testID="admin-note-sort-order"
      />

      <Text style={styles.label}>Blocks</Text>
      {blocks.map((block) => (
        <View key={block.id} style={styles.blockCard} testID={`admin-block-${block.id}`}>
          {block.type === 'paragraph' ? (
            <>
              <Text style={styles.blockKind}>Paragraph</Text>
              <TextInput
                style={styles.paraInput}
                multiline
                value={block.text}
                onChangeText={(txt) => updateParagraphText(block.id, txt)}
                testID={`admin-paragraph-${block.id}`}
              />
            </>
          ) : (
            <>
              <Text style={styles.blockKind}>Image (upload {block.uploadId.slice(0, 8)}…)</Text>
              <TextInput
                style={styles.captionInput}
                placeholder="Caption (optional)"
                value={block.caption ?? ''}
                onChangeText={(txt) => updateImageCaption(block.id, txt)}
                testID={`admin-image-caption-${block.id}`}
              />
            </>
          )}
          <TouchableOpacity onPress={() => removeBlock(block.id)} testID={`admin-remove-${block.id}`}>
            <Text style={styles.remove}>Remove block</Text>
          </TouchableOpacity>
        </View>
      ))}

      <View style={styles.rowBtns}>
        <TouchableOpacity style={[styles.secondaryBtn, styles.secondaryBtnLeft]} onPress={addParagraph} testID="admin-add-paragraph">
          <Text style={styles.secondaryBtnText}>+ Paragraph</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => void addImage()} testID="admin-add-image">
          <Text style={styles.secondaryBtnText}>+ Image</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.primaryBtn, saving && styles.disabled]}
        onPress={() => void handleSave()}
        disabled={saving}
        testID="admin-note-save"
      >
        <Text style={styles.primaryBtnText}>{saving ? 'Saving…' : 'Save note'}</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.mcqBtn} onPress={goMcqs} testID="admin-note-mcqs">
        <Text style={styles.mcqBtnText}>MCQs for this note →</Text>
      </TouchableOpacity>

      {effectiveNoteId ? (
        <TouchableOpacity
          style={styles.dangerBtn}
          onPress={() => void runDeleteNote()}
          testID="admin-note-delete"
        >
          <Text style={styles.dangerText}>Delete note</Text>
        </TouchableOpacity>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#f5f5f5' },
  inner: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 6 },
  titleInput: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fff',
    marginBottom: 12,
    fontSize: 16,
  },
  sortInput: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#fff',
    marginBottom: 16,
    maxWidth: 120,
  },
  blockCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  blockKind: { fontSize: 12, color: '#007AFF', marginBottom: 8, fontWeight: '600' },
  paraInput: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 8,
    textAlignVertical: 'top',
  },
  captionInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 8,
  },
  remove: { color: '#FF3B30', marginTop: 8, fontSize: 14 },
  rowBtns: { flexDirection: 'row', marginBottom: 12 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#e8f4ff',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  secondaryBtnLeft: { marginRight: 8 },
  secondaryBtnText: { color: '#007AFF', fontWeight: '600' },
  primaryBtn: {
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  disabled: { opacity: 0.6 },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  mcqBtn: { padding: 12, alignItems: 'center', marginBottom: 12 },
  mcqBtnText: { color: '#007AFF', fontWeight: '600', fontSize: 15 },
  dangerBtn: {
    padding: 14,
    borderWidth: 1,
    borderColor: '#FF3B30',
    borderRadius: 8,
    alignItems: 'center',
  },
  dangerText: { color: '#FF3B30', fontWeight: '600' },
});

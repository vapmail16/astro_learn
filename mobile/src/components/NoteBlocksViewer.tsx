import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, ActivityIndicator } from 'react-native';
import type { StudyNoteBlock } from '../types/api';
import { getApiBaseUrl } from '../api/baseUrl';
import { getToken } from '../auth/storage';

type Props = {
  blocks: StudyNoteBlock[];
};

function AuthenticatedImage({ uploadId }: { uploadId: string }) {
  const [headers, setHeaders] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const token = await getToken();
      if (!cancelled) {
        setHeaders(token ? { Authorization: `Bearer ${token}` } : {});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const uri = `${getApiBaseUrl()}/api/uploads/${uploadId}/file`;

  if (headers === null) {
    return (
      <View style={styles.imagePlaceholder}>
        <ActivityIndicator color="#007AFF" />
      </View>
    );
  }

  return (
    <Image
      testID="note-block-image"
      accessibilityRole="image"
      style={styles.image}
      resizeMode="contain"
      source={{ uri, headers }}
    />
  );
}

export function NoteBlocksViewer({ blocks }: Props) {
  return (
    <View style={styles.wrap} testID="note-blocks-viewer">
      {blocks.map((block) => {
        if (block.type === 'paragraph') {
          return (
            <Text key={block.id} style={styles.paragraph}>
              {block.text}
            </Text>
          );
        }

        return (
          <View key={block.id} style={styles.imageBlock}>
            <AuthenticatedImage uploadId={block.uploadId} />
            {block.caption ? (
              <Text style={styles.caption}>{block.caption}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 16,
  },
  paragraph: {
    fontSize: 16,
    color: '#222',
    lineHeight: 24,
  },
  imageBlock: {
    gap: 8,
  },
  image: {
    width: '100%',
    height: 220,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
  },
  imagePlaceholder: {
    width: '100%',
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
  },
  caption: {
    fontSize: 14,
    color: '#555',
    fontStyle: 'italic',
  },
});

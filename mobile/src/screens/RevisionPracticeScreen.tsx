import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { apiClient } from '../api/client';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import type { McqPayload } from '../types/api';
import { mcqOptionLabel } from '../utils/mcqDisplay';
import { NoteContextBlock } from '../components/NoteContextBlock';

type Props = NativeStackScreenProps<RootStackParamList, 'RevisionPractice'>;

export function RevisionPracticeScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [question, setQuestion] = useState<McqPayload | null>(null);
  const [poolSize, setPoolSize] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState<{
    correct: boolean;
    correctIndex: number;
    explanation?: string;
  } | null>(null);

  useEffect(() => {
    loadQuestion();
  }, []);

  const loadQuestion = async () => {
    setLoading(true);
    setShowResult(false);
    setResult(null);
    setSelectedIndex(null);
    try {
      const response = await apiClient.revisionNext({});

      setQuestion(response.question);
      setPoolSize(response.poolStats.eligible);

      if (response.question === null) {
        Alert.alert(
          'No Questions',
          'You haven\'t attempted any questions yet. Complete some Main practice first!',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      }
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to load questions');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!question || selectedIndex === null) return;
    setSubmitting(true);
    try {
      const response = await apiClient.revisionSubmit({
        questionId: question.id,
        chosenIndex: selectedIndex,
      });
      setResult({
        correct: response.correct,
        correctIndex: response.correctIndex,
        explanation: response.explanation,
      });
      setShowResult(true);
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to grade answer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    void loadQuestion();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading revision question...</Text>
      </View>
    );
  }

  if (!question) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>No Revision Questions</Text>
        <Text style={styles.emptyText}>
          Complete some Main practice questions first to build your revision pool!
        </Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container} testID="revision-practice-screen">
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.poolInfo} testID="pool-info">
          Revision Pool: {poolSize} questions
        </Text>
      </View>

      <ScrollView style={styles.content}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>REVISION MODE</Text>
        </View>

        <Text style={styles.questionText} testID="question-stem">
          {question.stem.trim() ? question.stem.trim() : 'Question text is missing for this item — update it in the CMS or run metadata import.'}
        </Text>

        <NoteContextBlock
          topicName={question.topicName ?? null}
          noteTitle={question.noteTitle?.trim() ? question.noteTitle : 'Study note'}
          notePreview={question.notePreview ?? null}
        />

        <View style={styles.optionsContainer}>
          {question.options.map((option, index) => {
            const isSelected = selectedIndex === index;
            const isCorrect = result?.correctIndex === index;
            const isWrong = showResult && isSelected && !result?.correct;

            return (
              <TouchableOpacity
                key={index}
                style={[
                  styles.optionButton,
                  isSelected && !showResult && styles.optionSelected,
                  showResult && isCorrect && styles.optionCorrect,
                  showResult && isWrong && styles.optionWrong,
                ]}
                onPress={() => !showResult && setSelectedIndex(index)}
                disabled={showResult}
                testID={`option-${index}`}
              >
                <Text style={[
                  styles.optionText,
                  (isSelected || isCorrect || isWrong) && styles.optionTextHighlight,
                ]}>
                  {mcqOptionLabel(index, option)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {showResult && result && (
          <View style={styles.resultContainer} testID="result-container">
            <Text style={[styles.resultText, result.correct ? styles.resultCorrect : styles.resultWrong]}>
              {result.correct ? '✓ Correct!' : '✗ Incorrect'}
            </Text>
            {result.explanation ? (
              <Text style={styles.explanationText} testID="explanation-text">
                {result.explanation}
              </Text>
            ) : null}
          </View>
        )}

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            ℹ️ In Revision mode, you practice questions you've already seen. Select your answer to review, then move to the next question.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {!showResult ? (
          <TouchableOpacity
            style={[styles.button, (selectedIndex === null || submitting) && styles.buttonDisabled]}
            onPress={() => void handleSubmit()}
            disabled={selectedIndex === null || submitting}
            testID="submit-button"
          >
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Submit Answer</Text>}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.button}
            onPress={handleNext}
            testID="next-button"
          >
            <Text style={styles.buttonText}>Next Question</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  header: {
    backgroundColor: '#fff',
    padding: 16,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    fontSize: 16,
    color: '#007AFF',
    marginBottom: 8,
  },
  poolInfo: {
    fontSize: 14,
    color: '#666',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FF9500',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 16,
  },
  badgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  questionText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 24,
    color: '#333',
    lineHeight: 26,
  },
  optionsContainer: {
    marginBottom: 20,
  },
  optionButton: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#e0e0e0',
  },
  optionSelected: {
    borderColor: '#FF9500',
    backgroundColor: '#FFF3E0',
  },
  optionCorrect: {
    borderColor: '#34C759',
    backgroundColor: '#E8F5E9',
  },
  optionWrong: {
    borderColor: '#FF3B30',
    backgroundColor: '#FFEBEE',
  },
  optionText: {
    fontSize: 16,
    color: '#333',
  },
  optionTextHighlight: {
    fontWeight: '600',
  },
  resultContainer: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  resultText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  resultCorrect: {
    color: '#34C759',
  },
  resultWrong: {
    color: '#FF3B30',
  },
  explanationText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  infoBox: {
    backgroundColor: '#E3F2FD',
    padding: 16,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  footer: {
    padding: 20,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  button: {
    backgroundColor: '#FF9500',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

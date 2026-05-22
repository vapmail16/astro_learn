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
import { randomUUID } from 'expo-crypto';
import { apiClient } from '../api/client';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import type { McqPayload, CycleInfo } from '../types/api';
import { mcqOptionLabel } from '../utils/mcqDisplay';
import { NoteContextBlock } from '../components/NoteContextBlock';

type Props = NativeStackScreenProps<RootStackParamList, 'MainPractice'>;

export function MainPracticeScreen({ navigation }: Props) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cycle, setCycle] = useState<CycleInfo | null>(null);
  const [question, setQuestion] = useState<McqPayload | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState<{
    correct: boolean;
    correctIndex: number;
    explanation?: string;
  } | null>(null);

  useEffect(() => {
    startOrResume();
  }, []);

  const startOrResume = async () => {
    setLoading(true);
    try {
      const response = await apiClient.startOrResume({ scope: {} });

      if (response.state === 'CYCLE_COMPLETE') {
        Alert.alert(
          'Cycle Complete!',
          'You have completed all questions in this cycle. Starting a new cycle...',
          [{ text: 'OK', onPress: () => startOrResume() }]
        );
        return;
      }

      setCycle(response.cycle);
      setQuestion(response.nextQuestion);
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to load questions');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (selectedIndex === null || !question || !cycle) return;

    setSubmitting(true);
    try {
      const response = await apiClient.submit({
        cycleId: cycle.id,
        questionId: question.id,
        chosenIndex: selectedIndex,
        clientAttemptId: randomUUID(),
        startedAtMs: Date.now(),
      });

      setResult({
        correct: response.correct,
        correctIndex: response.correctIndex,
        explanation: response.explanation,
      });
      setShowResult(true);
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Failed to submit answer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = async () => {
    setShowResult(false);
    setSelectedIndex(null);
    setResult(null);
    await startOrResume();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading questions...</Text>
      </View>
    );
  }

  if (!question) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No questions available</Text>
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
    <View style={styles.container} testID="main-practice-screen">
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        {cycle && (
          <Text style={styles.progress} testID="progress-text">
            Question {cycle.nextIndex + 1} of {cycle.eligibleCount}
          </Text>
        )}
      </View>

      <ScrollView style={styles.content}>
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
            <Text style={[
              styles.resultText,
              result.correct ? styles.resultCorrect : styles.resultWrong,
            ]}>
              {result.correct ? '✓ Correct!' : '✗ Incorrect'}
            </Text>
            {result.explanation && (
              <Text style={styles.explanationText} testID="explanation-text">
                {result.explanation}
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {!showResult ? (
          <TouchableOpacity
            style={[styles.button, (selectedIndex === null || submitting) && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={selectedIndex === null || submitting}
            testID="submit-button"
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Submit Answer</Text>
            )}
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
  emptyText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 20,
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
  progress: {
    fontSize: 14,
    color: '#666',
  },
  content: {
    flex: 1,
    padding: 20,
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
    borderColor: '#007AFF',
    backgroundColor: '#E3F2FD',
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
    marginTop: 8,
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
  footer: {
    padding: 20,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  button: {
    backgroundColor: '#007AFF',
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

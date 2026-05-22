import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { getUser, clearAuth } from '../auth/storage';
import { apiClient } from '../api/client';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import type { StoredUser } from '../auth/storage';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const [user, setUser] = useState<StoredUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    const storedUser = await getUser();
    setUser(storedUser);
    setLoading(false);
  };

  const handleResetMainPracticeDeck = () => {
    Alert.alert(
      'Shuffle practice deck?',
      'Use this after importing new questions or if cards still show old placeholders. Your current deck order and progress will restart.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Shuffle',
          onPress: async () => {
            try {
              await apiClient.startOrResume({ scope: {}, forceNewCycle: true });
              Alert.alert(
                'Done',
                'Open Main Practice — you should see freshly shuffled questions from the published pool.'
              );
            } catch (error) {
              Alert.alert(
                'Error',
                error instanceof Error ? error.message : 'Could not reset deck'
              );
            }
          },
        },
      ]
    );
  };

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.logout();
            } catch {
              // Ignore API errors on logout
            } finally {
              await clearAuth();
              navigation.replace('Login');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="home-screen">
      <View style={styles.header}>
        <Text style={styles.title}>Astro Learn</Text>
        {user && (
          <Text style={styles.userInfo} testID="user-email">
            {user.email}
          </Text>
        )}
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Study</Text>

        <TouchableOpacity
          style={styles.modeButton}
          onPress={() => navigation.navigate('StudyNotesTopics')}
          testID="study-notes-button"
        >
          <Text style={styles.modeTitle}>Study notes</Text>
          <Text style={styles.modeDescription}>
            Read curriculum notes organized by topic—paragraphs and figures from your course.
          </Text>
        </TouchableOpacity>

        {user?.role === 'admin' ? (
          <>
            <Text style={styles.sectionTitle}>Admin</Text>
            <TouchableOpacity
              style={styles.adminButton}
              onPress={() => navigation.navigate('AdminTopics')}
              testID="admin-cms-button"
            >
              <Text style={styles.adminTitle}>Manage content</Text>
              <Text style={styles.adminDescription}>
                Topics, study notes (text + images), and MCQs — server enforces admin-only writes.
              </Text>
            </TouchableOpacity>
          </>
        ) : null}

        <Text style={styles.sectionTitle}>Practice modes</Text>

        <TouchableOpacity
          style={styles.modeButton}
          onPress={() => navigation.navigate('MainPractice')}
          testID="main-practice-button"
        >
          <Text style={styles.modeTitle}>Main Practice</Text>
          <Text style={styles.modeDescription}>
            Complete all questions in your scope. Each question appears once per cycle.
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deckResetButton}
          onPress={handleResetMainPracticeDeck}
          testID="reset-main-practice-deck"
        >
          <Text style={styles.deckResetText}>Shuffle question deck (use after importing MCQs)</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.modeButton}
          onPress={() => navigation.navigate('RevisionPractice')}
          testID="revision-practice-button"
        >
          <Text style={styles.modeTitle}>Revision Mode</Text>
          <Text style={styles.modeDescription}>
            Review questions you've already attempted. Questions can repeat.
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.logoutButton}
        onPress={handleLogout}
        testID="logout-button"
      >
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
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
  header: {
    backgroundColor: '#007AFF',
    padding: 20,
    paddingTop: 60,
    paddingBottom: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  userInfo: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.9,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 16,
    color: '#333',
  },
  modeButton: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  modeTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    color: '#007AFF',
  },
  modeDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  adminButton: {
    backgroundColor: '#1a3a5c',
    padding: 20,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  adminTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    color: '#fff',
  },
  adminDescription: {
    fontSize: 14,
    color: '#e0e8f0',
    lineHeight: 20,
  },
  deckResetButton: {
    marginTop: -8,
    marginBottom: 16,
    paddingVertical: 10,
    alignItems: 'center',
  },
  deckResetText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  logoutButton: {
    margin: 20,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF3B30',
    alignItems: 'center',
  },
  logoutText: {
    color: '#FF3B30',
    fontSize: 16,
    fontWeight: '600',
  },
});

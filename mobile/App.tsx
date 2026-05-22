import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';
import { isAuthenticated } from './src/auth/storage';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { MainPracticeScreen } from './src/screens/MainPracticeScreen';
import { RevisionPracticeScreen } from './src/screens/RevisionPracticeScreen';
import { StudyNotesTopicsScreen } from './src/screens/StudyNotesTopicsScreen';
import { StudyNotesListScreen } from './src/screens/StudyNotesListScreen';
import { StudyNoteDetailScreen } from './src/screens/StudyNoteDetailScreen';
import { AdminTopicsScreen } from './src/screens/AdminTopicsScreen';
import { AdminTopicNotesScreen } from './src/screens/AdminTopicNotesScreen';
import { AdminNoteEditorScreen } from './src/screens/AdminNoteEditorScreen';
import { AdminMcqListScreen } from './src/screens/AdminMcqListScreen';
import { AdminMcqEditorScreen } from './src/screens/AdminMcqEditorScreen';
import type { RootStackParamList } from './src/navigation/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const authed = await isAuthenticated();
      setAuthenticated(authed);
    } catch {
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={authenticated ? 'Home' : 'Login'}
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="MainPractice" component={MainPracticeScreen} />
        <Stack.Screen name="RevisionPractice" component={RevisionPracticeScreen} />
        <Stack.Screen
          name="StudyNotesTopics"
          component={StudyNotesTopicsScreen}
          options={{
            headerShown: true,
            title: 'Study notes',
            headerBackTitle: 'Home',
          }}
        />
        <Stack.Screen
          name="StudyNotesList"
          component={StudyNotesListScreen}
          options={({ route }) => ({
            headerShown: true,
            title: route.params.topicName,
            headerBackTitle: 'Topics',
          })}
        />
        <Stack.Screen
          name="StudyNoteDetail"
          component={StudyNoteDetailScreen}
          options={{
            headerShown: true,
            title: 'Note',
            headerBackTitle: 'Notes',
          }}
        />
        <Stack.Screen
          name="AdminTopics"
          component={AdminTopicsScreen}
          options={{ headerShown: true, title: 'Content (admin)', headerBackTitle: 'Home' }}
        />
        <Stack.Screen
          name="AdminTopicNotes"
          component={AdminTopicNotesScreen}
          options={{ headerShown: true, headerBackTitle: 'Topics' }}
        />
        <Stack.Screen
          name="AdminNoteEditor"
          component={AdminNoteEditorScreen}
          options={{ headerShown: true, headerBackTitle: 'Notes' }}
        />
        <Stack.Screen
          name="AdminMcqList"
          component={AdminMcqListScreen}
          options={{ headerShown: true, headerBackTitle: 'Note' }}
        />
        <Stack.Screen
          name="AdminMcqEditor"
          component={AdminMcqEditorScreen}
          options={{ headerShown: true, headerBackTitle: 'MCQs' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

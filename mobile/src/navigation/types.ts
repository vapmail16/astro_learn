export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Home: undefined;
  MainPractice: undefined;
  RevisionPractice: undefined;
  StudyNotesTopics: undefined;
  StudyNotesList: { topicId: string; topicName: string };
  StudyNoteDetail: { noteId: string };
  AdminTopics: undefined;
  AdminTopicNotes: { topicId: string; topicName: string };
  AdminNoteEditor: { topicId: string; topicName: string; noteId?: string };
  AdminMcqList: { noteId: string; noteTitle: string };
  AdminMcqEditor: { noteId: string; noteTitle: string; mcqId?: string };
};

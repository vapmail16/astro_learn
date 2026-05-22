// API types matching backend OpenAPI spec

export type UserRole = 'admin' | 'learner';

export interface User {
  id: string;
  email: string;
  role: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: User;
}

export interface McqPayload {
  id: string;
  noteId: string;
  stem: string;
  options: string[];
  shuffleSeed: null;
  noteTitle: string;
  topicName: string | null;
  notePreview: string | null;
}

export interface CycleInfo {
  id: string;
  eligibleCount: number;
  nextIndex: number;
  cycleOrdinal: number;
  createdAt: string;
}

export interface StartOrResumeRequest {
  scope: {
    topicId?: string;
  };
  /** When true, server deletes the saved cycle for this scope and reshuffles from the current published pool. */
  forceNewCycle?: boolean;
}

export interface StartOrResumeResponse {
  scopeKey: string;
  cycle: CycleInfo;
  nextQuestion: McqPayload | null;
  state: 'IN_PROGRESS' | 'CYCLE_COMPLETE';
}

export interface SubmitRequest {
  cycleId: string;
  questionId: string;
  chosenIndex: number;
  clientAttemptId: string;
  startedAtMs?: number;
}

export interface SubmitResponse {
  correct: boolean;
  correctIndex: number;
  explanation?: string;
  cycle: {
    nextIndex: number;
    remaining: number;
  };
  nextQuestion: McqPayload | null;
  state: 'IN_PROGRESS' | 'CYCLE_COMPLETE';
}

export interface RevisionNextRequest {
  topicId?: string;
}

export interface RevisionNextResponse {
  question: McqPayload | null;
  poolStats: {
    eligible: number;
  };
}

export interface RevisionSubmitRequest {
  questionId: string;
  chosenIndex: number;
}

export interface RevisionSubmitResponse {
  correct: boolean;
  correctIndex: number;
  explanation?: string;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details: Record<string, unknown>;
  };
}

export interface TopicSummary {
  id: string;
  name: string;
}

export interface TopicsListResponse {
  topics: TopicSummary[];
}

export interface NoteSummary {
  id: string;
  title: string;
  sortOrder: number;
}

export interface NotesListResponse {
  notes: NoteSummary[];
}

export type StudyNoteParagraphBlock = {
  id: string;
  type: 'paragraph';
  text: string;
};

export type StudyNoteImageBlock = {
  id: string;
  type: 'image';
  uploadId: string;
  caption?: string;
};

export type StudyNoteBlock = StudyNoteParagraphBlock | StudyNoteImageBlock;

export interface StudyNoteDetail {
  id: string;
  title: string;
  blocks: StudyNoteBlock[];
  sortOrder: number;
  topicId: string;
}

export interface StudyNoteResponse {
  note: StudyNoteDetail;
}

/** Admin CMS — mirrors backend authoring API */

export interface CreateTopicRequest {
  name: string;
}

export interface CreateTopicResponse {
  topic: TopicSummary;
}

export interface CreateNoteRequest {
  title: string;
  blocks: StudyNoteBlock[];
  sortOrder?: number;
}

export interface CreateNoteResponse {
  note: StudyNoteDetail;
}

export interface UpdateNoteRequest {
  title?: string;
  blocks?: StudyNoteBlock[];
  sortOrder?: number;
}

export interface UpdateNoteResponse {
  note: StudyNoteDetail;
}

export interface UploadRecord {
  id: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

export interface UploadResponse {
  upload: UploadRecord;
}

export type McqStatus = 'draft' | 'published';

export interface McqAdminDetail {
  id: string;
  noteId: string;
  stem: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
  status: McqStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ListMcqsForNoteResponse {
  mcqs: McqAdminDetail[];
}

export interface CreateMcqRequest {
  stem: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation?: string;
  status?: McqStatus;
}

export interface CreateMcqResponse {
  mcq: McqAdminDetail;
}

export interface UpdateMcqRequest {
  stem?: string;
  options?: [string, string, string, string];
  correctIndex?: number;
  explanation?: string;
  status?: McqStatus;
}

export interface UpdateMcqResponse {
  mcq: McqAdminDetail;
}

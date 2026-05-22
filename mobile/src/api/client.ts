import { getToken } from '../auth/storage';
import { getApiBaseUrl } from './baseUrl';
import type {
  ApiError,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  StartOrResumeRequest,
  StartOrResumeResponse,
  SubmitRequest,
  SubmitResponse,
  RevisionNextRequest,
  RevisionNextResponse,
  RevisionSubmitRequest,
  RevisionSubmitResponse,
  TopicsListResponse,
  NotesListResponse,
  StudyNoteResponse,
  CreateTopicRequest,
  CreateTopicResponse,
  CreateNoteRequest,
  CreateNoteResponse,
  UpdateNoteRequest,
  UpdateNoteResponse,
  UploadResponse,
  ListMcqsForNoteResponse,
  CreateMcqRequest,
  CreateMcqResponse,
  UpdateMcqRequest,
  UpdateMcqResponse,
} from '../types/api';

export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = getApiBaseUrl()) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const token = await getToken();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token && !endpoint.includes('/auth/register') && !endpoint.includes('/auth/login')) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const methodUpper = ((options.method as string | undefined) ?? 'GET').toUpperCase();
    const isGet = methodUpper === 'GET';

    const response = await fetch(url, {
      ...options,
      cache: options.cache ?? (isGet ? 'no-store' : 'default'),
      headers,
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.error.message || `HTTP ${response.status}`);
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }

  // Auth endpoints
  async register(data: RegisterRequest): Promise<{ user: AuthResponse['user'] }> {
    return this.request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    return this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async logout(): Promise<void> {
    await this.request('/api/auth/logout', {
      method: 'POST',
    });
  }

  async getMe(): Promise<{ user: AuthResponse['user'] }> {
    return this.request('/api/auth/me', {
      method: 'GET',
    });
  }

  // Practice endpoints
  async startOrResume(data: StartOrResumeRequest): Promise<StartOrResumeResponse> {
    return this.request('/api/practice/main/start-or-resume', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async submit(data: SubmitRequest): Promise<SubmitResponse> {
    return this.request('/api/practice/main/submit', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async revisionNext(data: RevisionNextRequest): Promise<RevisionNextResponse> {
    return this.request('/api/practice/revision/next', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async revisionSubmit(data: RevisionSubmitRequest): Promise<RevisionSubmitResponse> {
    return this.request('/api/practice/revision/submit', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  /** Study notes (authenticated learners): browse curriculum by topic. */
  async listTopics(): Promise<TopicsListResponse> {
    return this.request('/api/topics', {
      method: 'GET',
    });
  }

  async listNotesForTopic(topicId: string): Promise<NotesListResponse> {
    return this.request(`/api/topics/${topicId}/notes`, {
      method: 'GET',
    });
  }

  async getStudyNote(noteId: string): Promise<StudyNoteResponse> {
    return this.request(`/api/notes/${noteId}`, {
      method: 'GET',
    });
  }

  // —— Admin CMS (requireAdmin on server; callers should gate UI with role === 'admin')

  async createTopic(data: CreateTopicRequest): Promise<CreateTopicResponse> {
    return this.request('/api/topics', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteTopic(topicId: string): Promise<void> {
    await this.request(`/api/topics/${topicId}`, {
      method: 'DELETE',
    });
  }

  async createNote(topicId: string, data: CreateNoteRequest): Promise<CreateNoteResponse> {
    return this.request(`/api/topics/${topicId}/notes`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateNote(noteId: string, data: UpdateNoteRequest): Promise<UpdateNoteResponse> {
    return this.request(`/api/notes/${noteId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteNote(noteId: string): Promise<void> {
    await this.request(`/api/notes/${noteId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Multipart upload — field name `file` (admin only).
   * @param asset uri must be readable by the native FormData implementation (e.g. ImagePicker result).
   */
  async uploadFile(asset: { uri: string; name: string; mimeType: string }): Promise<UploadResponse> {
    const url = `${this.baseUrl}/api/uploads`;
    const token = await getToken();
    const form = new FormData();
    form.append('file', {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType,
    } as unknown as Blob);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form,
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.error.message || `HTTP ${response.status}`);
    }

    return response.json() as Promise<UploadResponse>;
  }

  async listMcqsForNote(noteId: string): Promise<ListMcqsForNoteResponse> {
    return this.request(`/api/notes/${noteId}/mcqs`, {
      method: 'GET',
    });
  }

  async createMcq(noteId: string, data: CreateMcqRequest): Promise<CreateMcqResponse> {
    return this.request(`/api/notes/${noteId}/mcqs`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateMcq(mcqId: string, data: UpdateMcqRequest): Promise<UpdateMcqResponse> {
    return this.request(`/api/mcqs/${mcqId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteMcq(mcqId: string): Promise<void> {
    await this.request(`/api/mcqs/${mcqId}`, {
      method: 'DELETE',
    });
  }
}

export const apiClient = new ApiClient();

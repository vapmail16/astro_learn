import { apiClient, ApiClient } from '../client';
import * as storage from '../../auth/storage';
import { buildMockMcq } from '../../test-utils/buildMockMcq';

jest.mock('../../auth/storage');

global.fetch = jest.fn();

describe('ApiClient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
  });

  describe('register', () => {
    it('should register a new user', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 204,
      });

      await apiClient.register({ email: 'test@example.com', password: 'password123' });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/auth/register',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'test@example.com', password: 'password123' }),
        })
      );
    });

    it('should throw error on failed registration', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: { message: 'Email already exists' } }),
      });

      await expect(
        apiClient.register({ email: 'test@example.com', password: 'password123' })
      ).rejects.toThrow('Email already exists');
    });
  });

  describe('login', () => {
    it('should login and return auth response', async () => {
      const mockAuthResponse = {
        accessToken: 'test-token',
        expiresIn: 3600,
        user: { id: '123', email: 'test@example.com', role: 'learner' as const },
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockAuthResponse,
      });

      const response = await apiClient.login({ email: 'test@example.com', password: 'password123' });

      expect(response).toEqual(mockAuthResponse);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/auth/login',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ email: 'test@example.com', password: 'password123' }),
        })
      );
    });

    it('should throw error on invalid credentials', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: { message: 'Invalid credentials' } }),
      });

      await expect(
        apiClient.login({ email: 'wrong@example.com', password: 'wrong' })
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('logout', () => {
    it('should logout with bearer token', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 204,
      });

      await apiClient.logout();

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/auth/logout',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
    });

    it('should handle logout without token', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue(null);

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 204,
      });

      await apiClient.logout();

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/auth/logout',
        expect.objectContaining({
          method: 'POST',
          headers: expect.not.objectContaining({
            Authorization: expect.anything(),
          }),
        })
      );
    });
  });

  describe('getMe', () => {
    it('should fetch current user with bearer token', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockBody = {
        user: { id: 'u1', email: 'me@example.com', role: 'learner' as const },
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockBody,
      });

      const response = await apiClient.getMe();

      expect(response).toEqual(mockBody);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/auth/me',
        expect.objectContaining({
          method: 'GET',
          cache: 'no-store',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
    });
  });

  describe('startOrResume', () => {
    it('should start or resume practice session', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockResponse = {
        scopeKey: 'test-scope',
        cycle: { id: 'cycle-123', nextIndex: 0, remaining: 10 },
        nextQuestion: buildMockMcq({
          id: 'q1',
          noteId: 'n1',
          stem: 'What is 2+2?',
          options: ['3', '4', '5', '6'],
        }),
        state: 'IN_PROGRESS' as const,
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const response = await apiClient.startOrResume({ scope: {} });

      expect(response).toEqual(mockResponse);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/practice/main/start-or-resume',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
          body: JSON.stringify({ scope: {} }),
        })
      );
    });

    it('passes forceNewCycle when requesting a fresh shuffle', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          scopeKey: 'test-scope',
          cycle: {
            id: 'cycle-123',
            eligibleCount: 5,
            nextIndex: 0,
            cycleOrdinal: 1,
            createdAt: '2026-05-15T00:00:00Z',
          },
          nextQuestion: buildMockMcq({
            id: 'q1',
            noteId: 'n1',
            stem: 'Q?',
            options: ['a', 'b', 'c', 'd'],
          }),
          state: 'IN_PROGRESS',
        }),
      });

      await apiClient.startOrResume({ scope: {}, forceNewCycle: true });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/practice/main/start-or-resume',
        expect.objectContaining({
          body: JSON.stringify({ scope: {}, forceNewCycle: true }),
        })
      );
    });

    it('should handle empty pool error', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 409,
        json: async () => ({ error: { message: 'No published questions available' } }),
      });

      await expect(apiClient.startOrResume({ scope: {} })).rejects.toThrow(
        'No published questions available'
      );
    });
  });

  describe('submit', () => {
    it('should submit answer and return result', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockResponse = {
        correct: true,
        correctIndex: 1,
        explanation: 'Correct!',
        cycle: { nextIndex: 1, remaining: 9 },
        nextQuestion: null,
        state: 'IN_PROGRESS' as const,
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const response = await apiClient.submit({
        cycleId: 'cycle-123',
        questionId: 'q1',
        chosenIndex: 1,
        clientAttemptId: 'attempt-123',
        startedAtMs: Date.now(),
      });

      expect(response).toEqual(mockResponse);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/practice/main/submit',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
    });

    it('should handle submit with incorrect answer', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockResponse = {
        correct: false,
        correctIndex: 2,
        explanation: 'Incorrect. The correct answer is option 3.',
        cycle: { nextIndex: 1, remaining: 9 },
        nextQuestion: buildMockMcq({
          id: 'q2',
          noteId: 'n1',
          stem: 'Next question?',
          options: ['A', 'B', 'C', 'D'],
        }),
        state: 'IN_PROGRESS' as const,
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const response = await apiClient.submit({
        cycleId: 'cycle-123',
        questionId: 'q1',
        chosenIndex: 0,
        clientAttemptId: 'attempt-123',
        startedAtMs: Date.now(),
      });

      expect(response.correct).toBe(false);
      expect(response.correctIndex).toBe(2);
    });
  });

  describe('revisionNext', () => {
    it('should fetch next revision question', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockResponse = {
        question: buildMockMcq({
          id: 'q1',
          noteId: 'n1',
          stem: 'Revision question?',
          options: ['A', 'B', 'C', 'D'],
        }),
        poolStats: { eligible: 15 },
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const response = await apiClient.revisionNext({});

      expect(response).toEqual(mockResponse);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/practice/revision/next',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
          body: JSON.stringify({}),
        })
      );
    });

    it('should handle empty revision pool', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockResponse = {
        question: null,
        poolStats: { eligible: 0 },
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const response = await apiClient.revisionNext({});

      expect(response.question).toBeNull();
      expect(response.poolStats.eligible).toBe(0);
    });

    it('should support topic filtering', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockResponse = {
        question: buildMockMcq({
          id: 'q1',
          noteId: 'n1',
          stem: 'Topic-specific question?',
          options: ['A', 'B', 'C', 'D'],
        }),
        poolStats: { eligible: 5 },
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      await apiClient.revisionNext({ topicId: 'topic-123' });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/practice/revision/next',
        expect.objectContaining({
          body: JSON.stringify({ topicId: 'topic-123' }),
        })
      );
    });
  });

  describe('revisionSubmit', () => {
    it('posts selected answer to revision submit endpoint', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockResponse = {
        correct: false,
        correctIndex: 2,
        explanation: 'Option C is correct',
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const response = await apiClient.revisionSubmit({
        questionId: 'question-123',
        chosenIndex: 0,
      });

      expect(response).toEqual(mockResponse);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/practice/revision/submit',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
          body: JSON.stringify({ questionId: 'question-123', chosenIndex: 0 }),
        })
      );
    });
  });

  describe('study notes API', () => {
    it('should list topics', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockBody = {
        topics: [
          { id: 't1', name: 'Foundations' },
          { id: 't2', name: 'Charts' },
        ],
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockBody,
      });

      const response = await apiClient.listTopics();

      expect(response).toEqual(mockBody);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/topics',
        expect.objectContaining({
          method: 'GET',
          cache: 'no-store',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
    });

    it('should list notes for a topic', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockBody = {
        notes: [{ id: 'n1', title: 'Lesson 1', sortOrder: 0 }],
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockBody,
      });

      const response = await apiClient.listNotesForTopic('topic-uuid');

      expect(response).toEqual(mockBody);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/topics/topic-uuid/notes',
        expect.objectContaining({
          method: 'GET',
          cache: 'no-store',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
    });

    it('should fetch a study note', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');

      const mockBody = {
        note: {
          id: 'n1',
          title: 'Angles',
          sortOrder: 0,
          topicId: 't1',
          blocks: [{ id: 'b1', type: 'paragraph', text: 'Hello.' }],
        },
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockBody,
      });

      const response = await apiClient.getStudyNote('n1');

      expect(response).toEqual(mockBody);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/notes/n1',
        expect.objectContaining({
          method: 'GET',
          cache: 'no-store',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
    });
  });

  describe('admin CMS API', () => {
    it('creates topic with POST /api/topics', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({ topic: { id: 't-new', name: 'Topic' } }),
      });

      const res = await apiClient.createTopic({ name: 'Topic' });

      expect(res.topic.id).toBe('t-new');
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/topics',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ name: 'Topic' }),
        })
      );
    });

    it('deleteTopic sends DELETE /api/topics/:topicId', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({ ok: true, status: 204 });
      await apiClient.deleteTopic('topic-uuid');
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/topics/topic-uuid',
        expect.objectContaining({ method: 'DELETE' })
      );
    });

    it('uploadFile posts multipart to /api/uploads without JSON Content-Type header', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          upload: { id: 'u1', mimeType: 'image/png', byteSize: 12, createdAt: '2026-01-01' },
        }),
      });

      await apiClient.uploadFile({ uri: 'file:///x.png', name: 'x.png', mimeType: 'image/png' });
      const call = (global.fetch as jest.Mock).mock.calls[0];
      expect(call[0]).toBe('http://localhost:3000/api/uploads');
      const init = call[1] as RequestInit;
      expect(init.method).toBe('POST');
      expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
      expect(init.body).toBeTruthy();
    });

    it('deleteNote accepts 204', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({ ok: true, status: 204 });
      await apiClient.deleteNote('note-uuid');
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/notes/note-uuid',
        expect.objectContaining({ method: 'DELETE' })
      );
    });

    it('createNote POST /api/topics/:topicId/notes', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          note: {
            id: 'n-new',
            title: 'T',
            sortOrder: 0,
            topicId: 'topic-1',
            blocks: [],
          },
        }),
      });

      await apiClient.createNote('topic-1', { title: 'T', blocks: [], sortOrder: 0 });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/topics/topic-1/notes',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ title: 'T', blocks: [], sortOrder: 0 }),
        })
      );
    });

    it('updateNote PATCH /api/notes/:noteId', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          note: {
            id: 'n1',
            title: 'Updated',
            sortOrder: 1,
            topicId: 't1',
            blocks: [{ id: 'b1', type: 'paragraph', text: 'x' }],
          },
        }),
      });

      await apiClient.updateNote('n1', {
        title: 'Updated',
        blocks: [{ id: 'b1', type: 'paragraph', text: 'x' }],
        sortOrder: 1,
      });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/notes/n1',
        expect.objectContaining({ method: 'PATCH' })
      );
    });

    it('listMcqsForNote GET /api/notes/:noteId/mcqs', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      const mockBody = {
        mcqs: [
          {
            id: 'm1',
            noteId: 'n1',
            stem: 'Q',
            options: ['a', 'b', 'c', 'd'],
            correctIndex: 0,
            status: 'draft' as const,
            createdAt: '',
            updatedAt: '',
          },
        ],
      };
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockBody,
      });

      const res = await apiClient.listMcqsForNote('n1');
      expect(res).toEqual(mockBody);
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/notes/n1/mcqs',
        expect.objectContaining({ method: 'GET', cache: 'no-store' })
      );
    });

    it('createMcq POST /api/notes/:noteId/mcqs', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          mcq: {
            id: 'm-new',
            noteId: 'n1',
            stem: 'S',
            options: ['a', 'b', 'c', 'd'],
            correctIndex: 0,
            status: 'draft',
            createdAt: '',
            updatedAt: '',
          },
        }),
      });

      await apiClient.createMcq('n1', {
        stem: 'S',
        options: ['a', 'b', 'c', 'd'],
        correctIndex: 0,
        status: 'draft',
      });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/notes/n1/mcqs',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('updateMcq PATCH /api/mcqs/:mcqId', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          mcq: {
            id: 'm1',
            noteId: 'n1',
            stem: 'U',
            options: ['a', 'b', 'c', 'd'],
            correctIndex: 1,
            status: 'published',
            createdAt: '',
            updatedAt: '',
          },
        }),
      });

      await apiClient.updateMcq('m1', {
        stem: 'U',
        options: ['a', 'b', 'c', 'd'],
        correctIndex: 1,
        status: 'published',
      });

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/mcqs/m1',
        expect.objectContaining({ method: 'PATCH' })
      );
    });

    it('deleteMcq DELETE /api/mcqs/:mcqId', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({ ok: true, status: 204 });
      await apiClient.deleteMcq('m1');
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/mcqs/m1',
        expect.objectContaining({ method: 'DELETE' })
      );
    });

    it('uploadFile throws with server error message when response is not ok', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 413,
        json: async () => ({ error: { message: 'Payload too large' } }),
      });

      await expect(
        apiClient.uploadFile({ uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' })
      ).rejects.toThrow('Payload too large');
    });

    it('uploadFile throws with HTTP status when error body omits message', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue('test-token');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ error: {} }),
      });

      await expect(
        apiClient.uploadFile({ uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' })
      ).rejects.toThrow('HTTP 503');
    });

    it('uploadFile omits Authorization when there is no token', async () => {
      jest.spyOn(storage, 'getToken').mockResolvedValue(null);
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          upload: { id: 'u0', mimeType: 'image/png', byteSize: 1, createdAt: '2026-01-01' },
        }),
      });

      await apiClient.uploadFile({ uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' });

      const init = (global.fetch as jest.Mock).mock.calls[0][1] as RequestInit;
      expect(init.headers ?? {}).toEqual({});
    });
  });

  describe('error handling', () => {
    it('should handle HTTP 500 errors', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ error: { message: 'Internal server error' } }),
      });

      await expect(
        apiClient.login({ email: 'test@example.com', password: 'pass' })
      ).rejects.toThrow('Internal server error');
    });

    it('should fallback to HTTP status when error message is missing', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: {} }),
      });

      await expect(
        apiClient.login({ email: 'test@example.com', password: 'pass' })
      ).rejects.toThrow('HTTP 404');
    });
  });

  describe('custom base URL', () => {
    it('should support custom base URL', async () => {
      const customClient = new ApiClient('https://api.example.com');

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 204,
      });

      await customClient.register({ email: 'test@example.com', password: 'pass' });

      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.example.com/api/auth/register',
        expect.any(Object)
      );
    });
  });
});

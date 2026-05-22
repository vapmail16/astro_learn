import fs from 'fs';
import os from 'os';
import path from 'path';
import { randomUUID } from 'crypto';
import { parseMetadataMcqPack, topicNameFromPack } from '../metadataMcqPack';
import { runImportMetadataMcqs } from '../importMetadataMcqs';

describe('parseMetadataMcqPack', () => {
  it('parses a minimal valid pack', () => {
    const pack = parseMetadataMcqPack({
      session: 1,
      sessionTitle: 'Intro',
      noteTitle: 'Session 1 note',
      questions: [
        {
          id: 's1-q01',
          topic: 'Basics',
          stem: 'What is 2+2?',
          options: ['1', '2', '3', '4'],
          correctIndex: 3,
        },
      ],
    });
    expect(pack.questions).toHaveLength(1);
    expect(pack.questions[0].stem).toBe('What is 2+2?');
  });

  it('accepts drills ids like m0-q01', () => {
    const pack = parseMetadataMcqPack({
      session: 0,
      sessionTitle: 'Drills',
      noteTitle: 'Drills note',
      questions: [
        {
          id: 'm0-q01',
          topic: 'Planets',
          stem: 'Sun Sanskrit?',
          options: ['Surya', 'Chandra', 'Mangal', 'Shani'],
          correctIndex: 0,
        },
      ],
    });
    expect(pack.session).toBe(0);
    expect(topicNameFromPack(pack)).toContain('Metadata drills');
  });
});

describe('runImportMetadataMcqs', () => {
  it('creates topic, note, and upserts MCQs from fixture files', async () => {
    const metadataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcq-import-'));
    const fixtureName = 'session_fixture_mcqs.json';
    fs.writeFileSync(
      path.join(metadataDir, fixtureName),
      JSON.stringify({
        session: 99,
        sessionTitle: 'Fixture Session',
        noteTitle: 'Fixture note',
        description: 'Fixture description.',
        questions: [
          {
            id: 's99-q01',
            topic: 'T',
            stem: 'Fixture stem?',
            options: ['a', 'b', 'c', 'd'],
            correctIndex: 0,
          },
        ],
      }),
      'utf8'
    );

    const topicId = randomUUID();
    const noteId = randomUUID();

    const upsert = jest.fn().mockResolvedValue(undefined);
    const studyNoteFindFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ id: noteId });
    const topicFindFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ id: topicId });
    const topicCreate = jest.fn().mockResolvedValue({ id: topicId });
    const studyNoteCreate = jest.fn().mockResolvedValue({ id: noteId });

    const prisma = {
      topic: {
        findFirst: topicFindFirst,
        create: topicCreate,
      },
      studyNote: {
        findFirst: studyNoteFindFirst,
        create: studyNoteCreate,
      },
      mcqQuestion: {
        upsert,
      },
    };

    const summary = await runImportMetadataMcqs(prisma as never, {
      metadataDir,
      publishAll: true,
      fileNames: [fixtureName],
    });

    expect(summary.mcqsUpserted).toBe(1);
    expect(summary.filesProcessed).toEqual([fixtureName]);
    expect(topicCreate).toHaveBeenCalledTimes(1);
    expect(studyNoteCreate).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { externalId: 's99-q01' },
        create: expect.objectContaining({
          stem: 'Fixture stem?',
          status: 'published',
          externalId: 's99-q01',
        }),
      })
    );
  });
});

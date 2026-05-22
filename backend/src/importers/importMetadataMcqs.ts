import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type { PrismaClient } from '@prisma/client';
import type { McqStatus } from '@prisma/client';
import {
  parseMetadataMcqPack,
  topicNameFromPack,
  type MetadataMcqPack,
} from './metadataMcqPack';

export type ImportMetadataMcqsOptions = {
  metadataDir: string;
  /** When true, every imported question is stored as `published` (practice-visible). */
  publishAll: boolean;
  /** Basenames only, e.g. `session_1_mcqs.json`. When omitted, imports every `*_mcqs.json`. */
  fileNames?: string[];
};

export type ImportMetadataMcqsSummary = {
  filesProcessed: string[];
  topicsCreated: number;
  notesCreated: number;
  mcqsUpserted: number;
};

function listMcqPackFiles(metadataDir: string, filter?: string[]): string[] {
  const names = fs.readdirSync(metadataDir).filter((n) => n.endsWith('_mcqs.json'));
  const sorted = names.sort((a, b) => a.localeCompare(b, 'en'));
  if (!filter?.length) {
    return sorted;
  }
  const want = new Set(filter);
  return sorted.filter((n) => want.has(n));
}

async function ensureTopic(prisma: PrismaClient, name: string): Promise<{ id: string; created: boolean }> {
  const existing = await prisma.topic.findFirst({ where: { name } });
  if (existing) {
    return { id: existing.id, created: false };
  }
  const created = await prisma.topic.create({ data: { name } });
  return { id: created.id, created: true };
}

async function ensureStudyNote(
  prisma: PrismaClient,
  topicId: string,
  pack: MetadataMcqPack
): Promise<{ id: string; created: boolean }> {
  const existing = await prisma.studyNote.findFirst({
    where: {
      topicId,
      title: pack.noteTitle,
      deletedAt: null,
    },
  });
  if (existing) {
    return { id: existing.id, created: false };
  }

  const intro =
    pack.description?.trim() ||
    `${pack.sessionTitle} — curated MCQs imported from metadata (${pack.noteTitle}).`;

  const note = await prisma.studyNote.create({
    data: {
      topicId,
      title: pack.noteTitle,
      blocks: [
        {
          id: randomUUID(),
          type: 'paragraph',
          text: intro,
        },
      ],
    },
  });
  return { id: note.id, created: true };
}

function resolveQuestionStatus(
  publishAll: boolean,
  q: MetadataMcqPack['questions'][number]
): McqStatus {
  if (publishAll) {
    return 'published';
  }
  return (q.status ?? 'draft') as McqStatus;
}

export async function runImportMetadataMcqs(
  prisma: PrismaClient,
  options: ImportMetadataMcqsOptions
): Promise<ImportMetadataMcqsSummary> {
  const { metadataDir, publishAll, fileNames } = options;

  if (!fs.existsSync(metadataDir)) {
    throw new Error(`Metadata directory not found: ${metadataDir}`);
  }

  const files = listMcqPackFiles(metadataDir, fileNames);
  if (files.length === 0) {
    throw new Error(`No *_mcqs.json files found under ${metadataDir}`);
  }

  let topicsCreated = 0;
  let notesCreated = 0;
  let mcqsUpserted = 0;

  for (const file of files) {
    const fullPath = path.join(metadataDir, file);
    const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as unknown;
    const pack = parseMetadataMcqPack(raw);

    const topicName = topicNameFromPack(pack);
    const topic = await ensureTopic(prisma, topicName);
    if (topic.created) {
      topicsCreated += 1;
    }

    const note = await ensureStudyNote(prisma, topic.id, pack);
    if (note.created) {
      notesCreated += 1;
    }

    for (const q of pack.questions) {
      const status = resolveQuestionStatus(publishAll, q);

      await prisma.mcqQuestion.upsert({
        where: { externalId: q.id },
        create: {
          noteId: note.id,
          stem: q.stem,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation ?? null,
          status,
          externalId: q.id,
        },
        update: {
          noteId: note.id,
          stem: q.stem,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation ?? null,
          status,
          deletedAt: null,
        },
      });
      mcqsUpserted += 1;
    }
  }

  return {
    filesProcessed: files,
    topicsCreated,
    notesCreated,
    mcqsUpserted,
  };
}

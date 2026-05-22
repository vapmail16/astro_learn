import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import {
  CURRICULUM_TOPIC_ID,
  CURRICULUM_TOPIC_NAME,
  curriculumSessionNoteId,
} from '../src/curriculum/constants';
import { noteBlocksFromPlaintext } from '../src/curriculum/noteBlocksFromPlaintext';

const prisma = new PrismaClient();

const SESSION_FILES = [
  {
    ordinal: 1,
    fileName: 'session 1 ',
    displayTitle: 'Session 1: Introduction to Astrology',
  },
  {
    ordinal: 2,
    fileName: 'session 2',
    displayTitle: 'Session 2: Karma Theory, Type of Kundali & Nakshatra Basics',
  },
  {
    ordinal: 3,
    fileName: 'session 3',
    displayTitle:
      'Session 3: Nakshatra — Tri-pod of Astrology, Rahu/Ketu, Nakshatra distribution',
  },
  {
    ordinal: 4,
    fileName: 'session 4',
    displayTitle: 'Session 4: Nakshatra Shortcut Method, Characteristics & Vimshottari Years',
  },
] as const;

async function main() {
  const sessionNotesDir = path.resolve(__dirname, '../../session_notes');

  await prisma.topic.upsert({
    where: { id: CURRICULUM_TOPIC_ID },
    create: { id: CURRICULUM_TOPIC_ID, name: CURRICULUM_TOPIC_NAME },
    update: { name: CURRICULUM_TOPIC_NAME },
  });

  for (let i = 0; i < SESSION_FILES.length; i++) {
    const s = SESSION_FILES[i];
    const filePath = path.join(sessionNotesDir, s.fileName);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Curriculum seed: missing file ${filePath}`);
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const blocks = noteBlocksFromPlaintext(raw);
    const id = curriculumSessionNoteId(s.ordinal);
    await prisma.studyNote.upsert({
      where: { id },
      create: {
        id,
        topicId: CURRICULUM_TOPIC_ID,
        title: s.displayTitle,
        sortOrder: i,
        blocks,
      },
      update: {
        title: s.displayTitle,
        sortOrder: i,
        blocks,
      },
    });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

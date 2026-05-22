/* eslint-disable no-console -- CLI writes summary to stdout */
import 'dotenv/config';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { runImportMetadataMcqs } from './importMetadataMcqs';

async function main(): Promise<void> {
  const publishAll = process.argv.includes('--publish');
  const filesIdx = process.argv.indexOf('--files');
  let fileNames: string[] | undefined;
  if (filesIdx !== -1) {
    fileNames = process.argv.slice(filesIdx + 1).filter((a) => !a.startsWith('--'));
    if (fileNames.length === 0) {
      console.error('Usage: pass basenames after --files, e.g. --files session_1_mcqs.json');
      process.exit(1);
    }
  }

  const metadataDir = path.resolve(process.cwd(), '..', 'metadata');

  if (!publishAll) {
    console.warn(
      '[import-metadata-mcqs] Imported MCQs default to draft unless you pass --publish.\n' +
        'Practice mode only serves published questions.'
    );
  }

  const prisma = new PrismaClient();

  try {
    const summary = await runImportMetadataMcqs(prisma, {
      metadataDir,
      publishAll,
      fileNames,
    });

    console.log(JSON.stringify(summary, null, 2));

    if (!publishAll) {
      console.warn(
        '\nTip: restart practice cycles after publishing — existing learner cycles keep old ordering.'
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});

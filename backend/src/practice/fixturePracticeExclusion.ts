import {
  isIntegrationFixtureTopicName,
  isJestWorker,
} from '../curriculum/integrationFixtureTopics';

/** Note titles seeded by backend integration MCQ tests — omit from learner global practice pool only. */
const FIXTURE_NOTE_TITLES_LOWER = new Set(['practice note', 'test note for mcqs']);

const STEM_STARTS_WITH_REPLACEMENT_MCQ = /^replacement mcq\b/i;

/**
 * When true with an empty scope (no topicId), main practice / revision omit integration fixture MCQs.
 * Mirrors learner topic hiding: prod hides by default; Jest keeps fixtures unless opted out via env.
 */
export function hideIntegrationFixtureMcqsFromGlobalPractice(): boolean {
  if (!isJestWorker()) {
    return process.env.ASTRO_LEARN_SHOW_MCQ_FIXTURES !== '1';
  }
  return process.env.ASTRO_LEARN_HIDE_MCQ_FIXTURES_IN_TESTS === '1';
}

export function shouldExcludeIntegrationFixtureMcqFromGlobalPractice(input: {
  topicName: string | null;
  noteTitle: string;
  stem: string;
}): boolean {
  const { topicName, noteTitle, stem } = input;

  const name = topicName?.trim() ?? '';
  if (name && isIntegrationFixtureTopicName(name)) {
    return true;
  }

  const titleLc = noteTitle.trim().toLowerCase();
  if (FIXTURE_NOTE_TITLES_LOWER.has(titleLc)) {
    return true;
  }

  if (STEM_STARTS_WITH_REPLACEMENT_MCQ.test(stem.trim())) {
    return true;
  }

  return false;
}

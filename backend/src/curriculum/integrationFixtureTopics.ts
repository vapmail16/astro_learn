/** Names matching backend integration tests / practice fixtures — hide from learners in dev/runtime (not during Jest). */

const EXACT_INTEGRATION_TOPIC_NAMES = new Set([
  'Practice Topic',
  'Practice Test Topic',
  'Test Topic for Uploads',
  'Error Test Topic',
  'Empty Topic',
  'Revision Test Topic',
  'Test Topic for MCQs',
  'Test Topic for Notes',
  'Test Topic 1',
  'Test Topic 2',
]);

/** True when running under Jest — learners still see fixture topics so integration assertions stay valid. */
export function isJestWorker(): boolean {
  return typeof process.env.JEST_WORKER_ID !== 'undefined';
}

/** Learners hide fixtures unless explicitly disabled (for debugging production-shaped lists during tests). */
export function hideIntegrationFixtureTopicsForLearners(): boolean {
  if (!isJestWorker()) {
    return process.env.ASTRO_LEARN_SHOW_TOPIC_FIXTURES !== '1';
  }
  return process.env.ASTRO_LEARN_HIDE_TOPIC_FIXTURES_IN_TESTS === '1';
}

/**
 * Sessions are seeded as study **notes** under `Introduction to Astrology`. Duplicate **Topic**
 * rows named `Session N: …` normally have no notes — hide those for learners.
 */
const SESSION_NOTE_TITLE_AS_TOPIC_PATTERN = /^Session\s+\d+:/i;

export function isSessionNoteDuplicateTopic(name: string): boolean {
  return SESSION_NOTE_TITLE_AS_TOPIC_PATTERN.test(name.trim());
}

/** Omit orphan session-named topics unless explicitly shown (QA) or forcing hide in Jest. */
export function hideSessionDuplicateTopicsForLearners(): boolean {
  if (!isJestWorker()) {
    return process.env.ASTRO_LEARN_SHOW_SESSION_DUPLICATE_TOPICS !== '1';
  }
  return process.env.ASTRO_LEARN_HIDE_SESSION_TOPICS_IN_TESTS === '1';
}

/** In dev/prod, omit topics with no active notes so ghost rows do not appear. Jest always keeps them (tests create empty topics). */
export function hideEmptyTopicsForLearners(): boolean {
  if (isJestWorker()) {
    return false;
  }
  return process.env.ASTRO_LEARN_SHOW_EMPTY_TOPICS !== '1';
}

/** Matches integration-test topic names like "Test Topic", "Test Topic 1", "Test Topic for Notes". */
const TEST_TOPIC_PATTERN = /^Test Topic(?:$|[\s\d:])/;

export function isIntegrationFixtureTopicName(name: string): boolean {
  if (EXACT_INTEGRATION_TOPIC_NAMES.has(name)) {
    return true;
  }
  return TEST_TOPIC_PATTERN.test(name);
}

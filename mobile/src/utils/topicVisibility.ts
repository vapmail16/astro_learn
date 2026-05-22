const SESSION_TOPIC_PATTERN = /^session\s+\d+\s*:/i;
const METADATA_DRILLS_TOPIC_PATTERN = /^metadata drills\b/i;
const TOPIC_LEARNERS_CAN_T_DELETE_PATTERN = /^topic-learners-cant-delete-/i;
const DUPLICATE_TOPIC_PATTERN = /^(duplicate topic|legacy duplicate)\b/i;
const TEST_TOPIC_PATTERN = /^test topic(?:$|[\s\d:])/i;

const EXCLUDED_EXACT_TOPIC_NAMES = new Set([
  'practice topic',
  'practice test topic',
  'error test topic',
  'empty topic',
  'revision test topic',
  'test topic for uploads',
  'test topic for mcqs',
  'test topic for notes',
]);

/** Learner-facing/editable curriculum topics only (hides importer/system fixture topic names). */
export function shouldShowCurriculumTopicInUi(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return false;
  if (EXCLUDED_EXACT_TOPIC_NAMES.has(normalized)) return false;
  if (SESSION_TOPIC_PATTERN.test(normalized)) return false;
  if (METADATA_DRILLS_TOPIC_PATTERN.test(normalized)) return false;
  if (TOPIC_LEARNERS_CAN_T_DELETE_PATTERN.test(normalized)) return false;
  if (DUPLICATE_TOPIC_PATTERN.test(normalized)) return false;
  if (TEST_TOPIC_PATTERN.test(normalized)) return false;
  return true;
}

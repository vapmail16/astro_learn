import {
  hideEmptyTopicsForLearners,
  hideIntegrationFixtureTopicsForLearners,
  hideSessionDuplicateTopicsForLearners,
  isIntegrationFixtureTopicName,
  isJestWorker,
  isSessionNoteDuplicateTopic,
} from './integrationFixtureTopics';

describe('integrationFixtureTopics', () => {
  const prevWorker = process.env.JEST_WORKER_ID;
  const prevShow = process.env.ASTRO_LEARN_SHOW_TOPIC_FIXTURES;
  const prevHideInTests = process.env.ASTRO_LEARN_HIDE_TOPIC_FIXTURES_IN_TESTS;
  const prevShowSessionDup = process.env.ASTRO_LEARN_SHOW_SESSION_DUPLICATE_TOPICS;
  const prevHideSessionInTests = process.env.ASTRO_LEARN_HIDE_SESSION_TOPICS_IN_TESTS;
  const prevShowEmpty = process.env.ASTRO_LEARN_SHOW_EMPTY_TOPICS;

  afterEach(() => {
    process.env.JEST_WORKER_ID = prevWorker;
    process.env.ASTRO_LEARN_SHOW_TOPIC_FIXTURES = prevShow;
    process.env.ASTRO_LEARN_HIDE_TOPIC_FIXTURES_IN_TESTS = prevHideInTests;
    process.env.ASTRO_LEARN_SHOW_SESSION_DUPLICATE_TOPICS = prevShowSessionDup;
    process.env.ASTRO_LEARN_HIDE_SESSION_TOPICS_IN_TESTS = prevHideSessionInTests;
    process.env.ASTRO_LEARN_SHOW_EMPTY_TOPICS = prevShowEmpty;
  });

  it('matches explicit fixture topic names', () => {
    expect(isIntegrationFixtureTopicName('Practice Topic')).toBe(true);
    expect(isIntegrationFixtureTopicName('Test Topic for Uploads')).toBe(true);
    expect(isIntegrationFixtureTopicName('Introduction to Astrology')).toBe(false);
  });

  it('matches Test Topic variants used in integration tests', () => {
    expect(isIntegrationFixtureTopicName('Test Topic')).toBe(true);
    expect(isIntegrationFixtureTopicName('Test Topic 1')).toBe(true);
    expect(isIntegrationFixtureTopicName('Test Topic for Uploads')).toBe(true);
    expect(isIntegrationFixtureTopicName('Test Topics Club')).toBe(false);
  });

  it('detects orphan topics that duplicate session note titles', () => {
    expect(isSessionNoteDuplicateTopic('Session 1: Introduction to Astrology')).toBe(true);
    expect(isSessionNoteDuplicateTopic('  session 99: recap  ')).toBe(true);
    expect(isSessionNoteDuplicateTopic('Introduction to Astrology')).toBe(false);
  });

  it('hides session duplicate topics outside Jest by default', () => {
    delete process.env.JEST_WORKER_ID;
    delete process.env.ASTRO_LEARN_SHOW_SESSION_DUPLICATE_TOPICS;
    delete process.env.ASTRO_LEARN_HIDE_SESSION_TOPICS_IN_TESTS;
    expect(hideSessionDuplicateTopicsForLearners()).toBe(true);

    process.env.ASTRO_LEARN_SHOW_SESSION_DUPLICATE_TOPICS = '1';
    expect(hideSessionDuplicateTopicsForLearners()).toBe(false);
  });

  it('defaults to hiding fixtures for learners outside Jest', () => {
    delete process.env.JEST_WORKER_ID;
    delete process.env.ASTRO_LEARN_SHOW_TOPIC_FIXTURES;
    delete process.env.ASTRO_LEARN_HIDE_TOPIC_FIXTURES_IN_TESTS;
    expect(isJestWorker()).toBe(false);
    expect(hideIntegrationFixtureTopicsForLearners()).toBe(true);
  });

  it('does not hide for learners under Jest unless env forces it', () => {
    process.env.JEST_WORKER_ID = '1';
    delete process.env.ASTRO_LEARN_HIDE_TOPIC_FIXTURES_IN_TESTS;
    expect(hideIntegrationFixtureTopicsForLearners()).toBe(false);

    process.env.ASTRO_LEARN_HIDE_TOPIC_FIXTURES_IN_TESTS = '1';
    expect(hideIntegrationFixtureTopicsForLearners()).toBe(true);
  });

  it('never hides empty topics under Jest (integration tests rely on shell topics)', () => {
    process.env.JEST_WORKER_ID = '1';
    expect(hideEmptyTopicsForLearners()).toBe(false);
  });

  it('hides empty topics outside Jest unless ASTRO_LEARN_SHOW_EMPTY_TOPICS=1', () => {
    delete process.env.JEST_WORKER_ID;
    delete process.env.ASTRO_LEARN_SHOW_EMPTY_TOPICS;
    expect(hideEmptyTopicsForLearners()).toBe(true);
    process.env.ASTRO_LEARN_SHOW_EMPTY_TOPICS = '1';
    expect(hideEmptyTopicsForLearners()).toBe(false);
  });
});

import { shouldExcludeIntegrationFixtureMcqFromGlobalPractice } from '../fixturePracticeExclusion';

describe('fixturePracticeExclusion', () => {
  describe('shouldExcludeIntegrationFixtureMcqFromGlobalPractice', () => {
    it('returns true for integration fixture topic names', () => {
      expect(
        shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
          topicName: 'Practice Topic',
          noteTitle: 'Any',
          stem: 'Any?',
        }),
      ).toBe(true);

      expect(
        shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
          topicName: 'Test Topic for MCQs',
          noteTitle: 'Real note',
          stem: 'Stem',
        }),
      ).toBe(true);
    });

    it('returns false for Session topic names (real curriculum MCQ packs)', () => {
      expect(
        shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
          topicName: 'Session 1: Houses',
          noteTitle: 'N',
          stem: '?',
        }),
      ).toBe(false);
    });

    it('returns true for seeded fixture note titles', () => {
      expect(
        shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
          topicName: null,
          noteTitle: 'Practice Note',
          stem: '?',
        }),
      ).toBe(true);

      expect(
        shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
          topicName: null,
          noteTitle: 'Test Note for MCQs',
          stem: '?',
        }),
      ).toBe(true);
    });

    it('returns true when stem is replacement MCQ test copy', () => {
      expect(
        shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
          topicName: 'Introduction to Astrology',
          noteTitle: 'Real',
          stem: 'Replacement MCQ after delete test',
        }),
      ).toBe(true);
    });

    it('returns false for normal curriculum-shaped rows', () => {
      expect(
        shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
          topicName: 'Introduction to Astrology',
          noteTitle: 'Saturn basics',
          stem: 'Which planet rules discipline?',
        }),
      ).toBe(false);

      expect(
        shouldExcludeIntegrationFixtureMcqFromGlobalPractice({
          topicName: 'Planets',
          noteTitle: 'Mercury overview',
          stem: 'Which planet rules communication?',
        }),
      ).toBe(false);
    });
  });
});

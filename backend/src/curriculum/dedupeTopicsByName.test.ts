import { CURRICULUM_TOPIC_ID } from './constants';
import { dedupeTopicsByName } from './dedupeTopicsByName';

describe('dedupeTopicsByName', () => {
  const d = (iso: string) => new Date(iso);

  it('returns singleton groups unchanged', () => {
    const rows = [{ id: 'a', name: 'Only', createdAt: d('2026-01-01') }];
    expect(dedupeTopicsByName(rows)).toEqual(rows);
  });

  it('when duplicate Introduction topics exist, keeps CURRICULUM_TOPIC_ID row', () => {
    const rows = [
      { id: 'legacy-intro', name: 'Introduction to Astrology', createdAt: d('2026-01-01') },
      { id: CURRICULUM_TOPIC_ID, name: 'Introduction to Astrology', createdAt: d('2026-06-01') },
    ];
    expect(dedupeTopicsByName(rows)).toEqual([
      { id: CURRICULUM_TOPIC_ID, name: 'Introduction to Astrology', createdAt: d('2026-06-01') },
    ]);
  });

  it('for other duplicate names keeps oldest createdAt', () => {
    const rows = [
      { id: 'b', name: 'Other', createdAt: d('2026-02-01') },
      { id: 'a', name: 'Other', createdAt: d('2026-01-01') },
    ];
    expect(dedupeTopicsByName(rows)).toEqual([
      { id: 'a', name: 'Other', createdAt: d('2026-01-01') },
    ]);
  });
});

import { sortTopicsCurriculumFirst } from './sortTopicsCurriculumFirst';

describe('sortTopicsCurriculumFirst', () => {
  it('places the curriculum topic name first and sorts the rest alphabetically', () => {
    const sorted = sortTopicsCurriculumFirst(
      [
        { id: '1', name: 'Zebra Topic' },
        { id: '2', name: 'Introduction to Astrology' },
        { id: '3', name: 'Alpha Topic' },
      ],
      'Introduction to Astrology'
    );
    expect(sorted.map((t) => t.name)).toEqual(['Introduction to Astrology', 'Alpha Topic', 'Zebra Topic']);
  });

  it('is a stable sort aside from curriculum bump (uses localeCompare)', () => {
    const sorted = sortTopicsCurriculumFirst(
      [
        { id: 'a', name: 'B' },
        { id: 'b', name: 'A' },
      ],
      'Missing'
    );
    expect(sorted.map((t) => t.name)).toEqual(['A', 'B']);
  });
});

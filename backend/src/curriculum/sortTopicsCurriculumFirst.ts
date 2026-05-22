/** Stable list: curriculum topic (by name) first, then alphabetical by topic name. */
export function sortTopicsCurriculumFirst<T extends { name: string }>(
  topics: T[],
  curriculumTopicName: string
): T[] {
  return [...topics].sort((a, b) => {
    const aCur = a.name === curriculumTopicName;
    const bCur = b.name === curriculumTopicName;
    if (aCur !== bCur) {
      return aCur ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

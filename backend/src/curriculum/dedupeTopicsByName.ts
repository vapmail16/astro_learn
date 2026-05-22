import { CURRICULUM_TOPIC_ID } from './constants';

export type TopicDedupeRow = { id: string; name: string; createdAt: Date };
const normalizeTopicName = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** Collapse duplicate topic names (multiple Topic rows). Prefer seeded curriculum id; else oldest row. */
export function dedupeTopicsByName(topics: TopicDedupeRow[]): TopicDedupeRow[] {
  const byName = new Map<string, TopicDedupeRow[]>();
  for (const t of topics) {
    const list = byName.get(normalizeTopicName(t.name)) ?? [];
    list.push(t);
    byName.set(normalizeTopicName(t.name), list);
  }

  const out: TopicDedupeRow[] = [];
  for (const group of byName.values()) {
    if (group.length === 1) {
      out.push(group[0]);
      continue;
    }
    const curriculum = group.find((t) => t.id === CURRICULUM_TOPIC_ID);
    if (curriculum) {
      out.push(curriculum);
      continue;
    }
    const sorted = [...group].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    out.push(sorted[0]);
  }

  return out;
}

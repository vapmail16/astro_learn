/**
 * Build canonical scopeKey per §5.4
 * Format: topic:<uuid|null>|publishedOnly:true|catalog:global|learner:<user_uuid>
 */
export function buildScopeKey(params: {
  topicId?: string;
  userId: string;
}): string {
  const { topicId, userId } = params;
  const topicPart = topicId ? topicId : 'null';
  return `topic:${topicPart}|publishedOnly:true|catalog:global|learner:${userId}`;
}

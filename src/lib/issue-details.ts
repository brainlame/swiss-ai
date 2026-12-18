export type OptionalIssueDetails = {
  title: string;
  tags: string[];
  explanation: string;
};
export function validateIssueDetails(
  explanation: unknown = '',
  title: unknown = '',
  tags: unknown = [],
): OptionalIssueDetails {
  if (typeof explanation !== 'string' || explanation.length > 25000)
    throw new Error('Keep the explanation to 25,000 characters or fewer.');
  if (typeof title !== 'string' || title.length > 120)
    throw new Error('Keep the title to 120 characters or fewer.');
  if (
    !Array.isArray(tags) ||
    tags.length > 3 ||
    tags.some((t) => typeof t !== 'string' || !t.trim() || t.length > 30)
  )
    throw new Error('Use up to 3 tags, each 1–30 characters.');
  const cleaned = tags.map((t) => t.trim());
  if (new Set(cleaned.map((t) => t.toLowerCase())).size !== cleaned.length)
    throw new Error('Use different tags.');
  return {
    explanation: explanation.trim(),
    title: title.trim(),
    tags: cleaned,
  };
}
export function parseIssueTags(value: string): string[] {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}
export function editableExplanation(item: {
  explanation?: string | null;
  description: string;
  improvement: string;
}): string {
  return (
    item.explanation ??
    [
      item.description.trim(),
      item.improvement.trim()
        ? 'What I would prefer:\n' + item.improvement.trim()
        : '',
    ]
      .filter(Boolean)
      .join('\n\n')
  );
}

export function issueLabel(item: {
  id: string;
  title?: string;
  explanation?: string | null;
  description: string;
  improvement: string;
}): string {
  return (
    [item.title, item.explanation, item.description, item.improvement]
      .find((value) => value?.trim())
      ?.trim() || 'Issue ' + item.id
  );
}

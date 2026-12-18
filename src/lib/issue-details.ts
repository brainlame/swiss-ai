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
  return item.explanation ?? item.description + '\n' + item.improvement;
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

// The issue page headline: the saved title, otherwise the first sentence of
// the explanation (shortened at a word boundary), otherwise a generic label.
export function issueHeading(item: {
  title?: string;
  explanation?: string | null;
  description: string;
  improvement: string;
}): string {
  const title = item.title?.trim();
  if (title) return title;
  const text = editableExplanation(item).trim();
  if (!text) return 'Issue details';
  const first = (
    /^.+?[.!?](?=\s|$)/.exec(text.split('\n')[0])?.[0] ?? text.split('\n')[0]
  ).trim();
  if (first.length <= 90) return first;
  return first.slice(0, 90).replace(/\s+\S*$/, '') + '…';
}

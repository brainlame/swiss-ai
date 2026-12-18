export type IssuePrototype = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
// Public numbering can change without renumbering the established SQL layouts.
export type IssueLayout = IssuePrototype;
export const prototypeOptions = [
  { id: 1, label: 'Tags and conversation', layout: 8 },
  { id: 2, label: 'Title and conversation', layout: 7 },
  { id: 3, label: 'Vote then comment', layout: 3 },
  { id: 4, label: 'Conversation', layout: 6 },
  { id: 5, label: 'Minimalist', layout: 1 },
  { id: 6, label: 'Full participation', layout: 2 },
  { id: 7, label: 'Description heading', layout: 5 },
  { id: 8, label: 'Interested / Not interested', layout: 4 },
] as const;
export function layoutFor(prototype: IssuePrototype): IssueLayout {
  return prototypeOptions[prototype - 1].layout;
}
export function prototypeForLayout(layout: IssueLayout): IssuePrototype {
  return prototypeOptions.find((option) => option.layout === layout)!.id;
}
export function prototypePath(prototype: IssuePrototype): string {
  return prototype === 1 ? '/issues' : '/issues/p' + prototype;
}
export function prototypeFor(path: string): IssuePrototype {
  return Number(/^\/issues\/p([2-8])$/.exec(path)?.[1] ?? 1) as IssuePrototype;
}
export function overviewReturn(value: unknown): string {
  if (typeof value !== 'string' || /[\\\r\n]/.test(value)) return '/issues';
  try {
    const url = new URL(value, 'https://local.invalid');
    if (
      url.origin !== 'https://local.invalid' ||
      !/^\/(issues(?:\/p[2-8])?|my-issues)$/.test(url.pathname) ||
      !value.startsWith('/')
    )
      return '/issues';
    return url.pathname + url.search;
  } catch {
    return '/issues';
  }
}

export function previewHeading(
  description: unknown,
  preferred: string,
  variant: IssuePrototype,
): string {
  return variant === 5 && typeof description === 'string' && description.trim()
    ? description
    : preferred;
}

export function isPersonalPrototype(value: unknown): value is 3 | 6 | 7 | 8 {
  return value === 3 || value === 6 || value === 7 || value === 8;
}

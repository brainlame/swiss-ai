export type IssuePrototype = 1 | 2 | 3 | 4 | 5;
export function prototypeFor(path: string): IssuePrototype {
  return Number(/^\/issues\/p([2-5])$/.exec(path)?.[1] ?? 1) as IssuePrototype;
}
export function overviewReturn(value: unknown): string {
  if (typeof value !== 'string' || /[\\\r\n]/.test(value)) return '/issues';
  try {
    const url = new URL(value, 'https://local.invalid');
    if (
      url.origin !== 'https://local.invalid' ||
      !/^\/(issues(?:\/p[2-5])?|my-issues)$/.test(url.pathname) ||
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

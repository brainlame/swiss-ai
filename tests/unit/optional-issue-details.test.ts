import { it, expect } from 'vitest';
import {
  validateIssueDetails,
  parseIssueTags,
  editableExplanation,
} from '../../src/lib/issue-details';
it('accepts missing/blank optional fields and normalizes submitted tags', () => {
  expect(validateIssueDetails()).toEqual({
    title: '',
    explanation: '',
    tags: [],
  });
  expect(validateIssueDetails('  \n ', '  ', [])).toEqual({
    title: '',
    explanation: '',
    tags: [],
  });
  expect(
    validateIssueDetails(
      ' What happened ',
      ' A title ',
      parseIssueTags('privacy, helpfulness, '),
    ),
  ).toEqual({
    title: 'A title',
    explanation: 'What happened',
    tags: ['privacy', 'helpfulness'],
  });
});
it('rejects malformed, duplicate and oversized optional fields', () => {
  for (const args of [
    [null, '', []],
    ['', 'x'.repeat(121), []],
    ['x'.repeat(25001), '', []],
    ['', '', ['one', 'two', 'three', 'four']],
    ['', '', ['  ']],
    ['', '', ['Privacy', 'privacy']],
    ['', '', [1]],
  ] as any[])
    expect(() =>
      validateIssueDetails(...(args as [unknown, unknown, unknown])),
    ).toThrow();
});
it('combines historical content without silently reviving explicitly cleared content', () => {
  expect(
    editableExplanation({ description: 'Before', improvement: 'After' }),
  ).toBe('Before\n\nWhat I would prefer:\nAfter');
  expect(
    editableExplanation({
      description: 'Before',
      improvement: 'After',
      explanation: '',
    }),
  ).toBe('');
});

it('retains both historical text limits when combining an older submission', () => {
  const combined = editableExplanation({
    description: 'd'.repeat(10000),
    improvement: 'p'.repeat(10000),
  });
  expect(() => validateIssueDetails(combined)).not.toThrow();
});

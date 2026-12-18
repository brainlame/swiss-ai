import { describe, expect, it } from 'vitest';
import { issueHeading } from '../../src/lib/issue-details';
const base = { description: '', improvement: '' };
describe('issue page headline', () => {
  it('prefers the saved title', () => {
    expect(
      issueHeading({ ...base, title: '  Bus board  ', explanation: 'X.' }),
    ).toBe('Bus board');
  });
  it('falls back to the first sentence of the explanation', () => {
    expect(
      issueHeading({
        ...base,
        explanation: 'It made up a bus time. Then it apologised.',
      }),
    ).toBe('It made up a bus time.');
    expect(
      issueHeading({
        title: '',
        explanation: null,
        description: 'Legacy description first',
        improvement: 'Preferred behaviour',
      }),
    ).toBe('Legacy description first');
  });
  it('shortens long sentences at a word boundary', () => {
    const heading = issueHeading({ ...base, explanation: 'word '.repeat(40) });
    expect(heading.length).toBeLessThanOrEqual(91);
    expect(heading.endsWith('word…')).toBe(true);
  });
  it('uses a generic label when nothing is written', () => {
    expect(issueHeading({ ...base, title: '', explanation: '' })).toBe(
      'Issue details',
    );
  });
});

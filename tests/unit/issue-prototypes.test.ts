import { describe, it, expect, vi } from 'vitest';
import {
  cardFor,
  discussionVariant,
  overviewReturn,
  parsePrototype,
  prototypeOptions,
  prototypeFor,
} from '../../src/lib/issue-prototypes';
import { POST } from '../../src/routes/api/issues/[id]/interest/+server';
describe('prototype context and private preference boundary', () => {
  it('defines six prototypes in order with the requested card contents', () => {
    expect(prototypeOptions.map((option) => option.id)).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
    const shown = (id: 1 | 2 | 3 | 4 | 5 | 6) => {
      const c = cardFor(id);
      return [
        c.heading,
        c.tags && 'tags',
        c.description && 'description',
        c.conversation !== 'none' && 'conversation:' + c.conversation,
        c.participation,
      ].filter(Boolean);
    };
    expect(shown(1)).toEqual([
      'title',
      'tags',
      'conversation:shown',
      'personal',
    ]);
    expect(shown(2)).toEqual(['title', 'conversation:expanded', 'personal']);
    expect(shown(3)).toEqual([
      'title',
      'description',
      'conversation:collapsed',
      'vote',
    ]);
    expect(shown(4)).toEqual(['title', 'tags', 'description', 'vote']);
    expect(shown(5)).toEqual(['title', 'none']);
    expect(shown(6)).toEqual(['title', 'tags', 'description', 'public']);
    expect(prototypeOptions.map((o) => discussionVariant(o.card))).toEqual([
      3,
      3,
      3,
      3,
      null,
      2,
    ]);
    for (const value of ['0', '7', '8', '1.0', ' 1', null, 3])
      expect(parsePrototype(value)).toBeNull();
    expect(parsePrototype('6')).toBe(6);
  });
  it('only accepts exact local overview paths and preserves query settings', () => {
    for (const path of [
      '/issues',
      '/issues/p2',
      '/issues/p3',
      '/issues/p4',
      '/issues/p5',
      '/issues/p6',
      '/my-issues',
    ])
      expect(overviewReturn(path + '?q=hello&sort=discussed')).toBe(
        path + '?q=hello&sort=discussed',
      );
    for (const path of [
      'https://evil.test',
      '//evil.test',
      '/issues/p7',
      '/issues/p8',
      '/issues/p9',
      '/issues/123',
      '/issues/../settings',
      '/issues\\evil',
      '/signin',
      null,
    ])
      expect(overviewReturn(path)).toBe('/issues');
    expect(prototypeFor('/issues/p5')).toBe(5);
    expect(prototypeFor('/issues/p6')).toBe(6);
    expect(prototypeFor('/issues/p7')).toBe(1);
    expect(prototypeFor('/issues/p8')).toBe(1);
  });
  it('rejects forged or unauthenticated preference mutations without database calls', async () => {
    for (const [user, origin, value, status] of [
      [null, 'https://app.test', 'interested', 401],
      [{}, 'https://evil.test', 'interested', 403],
      [{}, 'https://app.test', 'forged', 400],
    ] as const) {
      const rpc = vi.fn();
      const event = {
        locals: { user, supabase: { rpc } },
        params: { id: 'aaaaaaaa-0000-4000-8000-000000000001' },
        url: new URL('https://app.test/api'),
        request: new Request('https://app.test/api', {
          method: 'POST',
          headers: { origin },
          body: JSON.stringify({ value }),
        }),
      };
      await expect(POST(event as any)).rejects.toMatchObject({ status });
      expect(rpc).not.toHaveBeenCalled();
    }
  });
});

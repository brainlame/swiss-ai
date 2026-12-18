import { describe, it, expect, vi } from 'vitest';
import {
  overviewReturn,
  layoutFor,
  prototypeForLayout,
  prototypeOptions,
  prototypeFor,
  previewHeading,
} from '../../src/lib/issue-prototypes';
import { POST } from '../../src/routes/api/issues/[id]/interest/+server';
describe('prototype context and private preference boundary', () => {
  it('matches the requested public order with reversible layout mappings', () => {
    expect(prototypeOptions.map((option) => option.layout)).toEqual([
      8, 7, 3, 6, 1, 2, 5, 4,
    ]);
    for (const option of prototypeOptions) {
      expect(layoutFor(option.id)).toBe(option.layout);
      expect(prototypeForLayout(option.layout)).toBe(option.id);
    }
  });
  it('uses description for P5 with safe historical fallbacks', () => {
    expect(previewHeading('Description', 'Preferred', 5)).toBe('Description');
    expect(previewHeading('Description', 'Preferred', 1)).toBe('Preferred');
    for (const value of [null, undefined, '', '   '])
      expect(previewHeading(value, 'Preferred', 5)).toBe('Preferred');
    const long = '<script>not trusted HTML</script>'.repeat(100);
    expect(previewHeading(long, 'Preferred', 5)).toBe(long);
  });
  it('only accepts exact local overview paths and preserves query settings', () => {
    for (const path of [
      '/issues',
      '/issues/p2',
      '/issues/p3',
      '/issues/p4',
      '/issues/p5',
      '/issues/p6',
      '/issues/p7',
      '/issues/p8',
      '/my-issues',
    ])
      expect(overviewReturn(path + '?q=hello&sort=discussed')).toBe(
        path + '?q=hello&sort=discussed',
      );
    for (const path of [
      'https://evil.test',
      '//evil.test',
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

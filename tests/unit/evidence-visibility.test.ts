import { describe, it, expect, vi } from 'vitest';
import { GET } from '../../src/routes/api/issues/[id]/evidence/[order]/+server';
const id = 'aaaaaaaa-0000-4000-8000-000000000001';
function event(visible: boolean) {
  const download = vi.fn(async () => ({
    data: new Blob(['synthetic'], { type: 'image/png' }),
    error: null,
  }));
  const chain: any = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({
      data: visible ? { storage_path: 'random/path.png' } : null,
      error: null,
    }),
  };
  return {
    event: {
      params: { id, order: '0' },
      locals: {
        supabase: {
          from: () => chain,
          storage: { from: () => ({ download }) },
        },
      },
    } as unknown as Parameters<typeof GET>[0],
    download,
  };
}
describe('moderation-aware evidence delivery', () => {
  it('never downloads evidence hidden by database permissions', async () => {
    const e = event(false);
    await expect(GET(e.event)).rejects.toMatchObject({ status: 404 });
    expect(e.download).not.toHaveBeenCalled();
  });
  it('streams visible evidence without a cached signed URL', async () => {
    const e = event(true);
    const r = await GET(e.event);
    expect(r.headers.get('cache-control')).toBe('private, no-store');
    expect(r.headers.get('content-type')).toBe('image/png');
    expect(await r.text()).toBe('synthetic');
  });
});

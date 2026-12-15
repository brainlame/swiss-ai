import { describe, it, expect, vi } from 'vitest';
import { POST } from '../../src/routes/api/admin/moderation/+server';
import { tutorialSteps } from '#lib/tutorial-steps.js';
const id = 'aaaaaaaa-0000-4000-8000-000000000001';
function event(
  admin = true,
  signedIn = true,
  origin = 'https://app.test',
  body: unknown = {
    kind: 'issue',
    id,
    hide: true,
    reason: 'Internal test reason',
  },
) {
  return {
    locals: {
      user: signedIn ? { id } : null,
      supabase: {
        rpc: vi.fn(async (name: string) => ({
          data: name === 'is_admin' ? admin : null,
          error: null,
        })),
      },
    },
    url: new URL('https://app.test/api/admin/moderation'),
    request: new Request('https://app.test/api/admin/moderation', {
      method: 'POST',
      headers: { origin },
      body: JSON.stringify(body),
    }),
  } as unknown as Parameters<typeof POST>[0];
}
describe('moderation request boundaries', () => {
  it('requires verified authentication and a fresh role before changing visibility', async () => {
    await expect(POST(event(false, false))).rejects.toMatchObject({
      status: 401,
    });
    await expect(POST(event(false))).rejects.toMatchObject({ status: 403 });
  });
  it('rejects cross-origin and invalid reasons, and ignores supplied moderator identities', async () => {
    await expect(
      POST(event(true, true, 'https://evil.test')),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      POST(
        event(true, true, undefined, {
          kind: 'comment',
          id,
          hide: true,
          reason: ' ',
        }),
      ),
    ).rejects.toMatchObject({ status: 400 });
    const e = event(true, true, undefined, {
      kind: 'comment',
      id,
      hide: true,
      reason: 'Internal test reason',
      moderator: 'forged',
    });
    expect((await POST(e)).status).toBe(200);
    expect(e.locals.supabase.rpc).toHaveBeenLastCalledWith(
      'moderate_contribution',
      {
        p_kind: 'comment',
        p_id: id,
        p_hide: true,
        p_reason: 'Internal test reason',
      },
    );
  });
  it('restores without requiring a new reason and returns no internal audit data', async () => {
    const response = await POST(
      event(true, true, undefined, { kind: 'issue', id, hide: false }),
    );
    expect(await response.json()).toEqual({ saved: true });
  });
});
describe('participation tutorial copy', () => {
  it('keeps six stages with truthful contribution framing and real controls', () => {
    expect([
      ...new Set(Object.values(tutorialSteps).map((s) => s.number)),
    ]).toEqual([1, 2, 3, 4, 5, 6]);
    expect(tutorialSteps.welcome.text).toContain('do not automatically change');
    expect(tutorialSteps.comment.text).toContain('current vote');
    expect(tutorialSteps.submit.text).toContain('real contribution');
    expect(tutorialSteps.reference.text).toContain('beyond');
  });
});

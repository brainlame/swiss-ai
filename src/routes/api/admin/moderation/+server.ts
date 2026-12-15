import { error, json } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/admin.js';
import { UUID } from '#lib/validation.js';
export const POST = async (event) => {
  await requireAdmin(event);
  if (event.request.headers.get('origin') !== event.url.origin)
    error(403, 'Invalid request origin.');
  const raw = await event.request.text();
  if (raw.length > 4096) error(413, 'Keep the reason to 500 characters.');
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    error(400, 'Invalid moderation request.');
  }
  if (
    !body ||
    !['issue', 'comment'].includes(body.kind) ||
    !UUID.test(body.id ?? '') ||
    typeof body.hide !== 'boolean' ||
    (body.hide &&
      (typeof body.reason !== 'string' ||
        !body.reason.trim() ||
        body.reason.length > 500))
  )
    error(400, 'Provide a target and a short internal reason.');
  const result = await event.locals.supabase.rpc('moderate_contribution', {
    p_kind: body.kind,
    p_id: body.id,
    p_hide: body.hide,
    p_reason: body.hide ? body.reason : null,
  });
  if (result.error)
    error(
      result.error.code === '42501'
        ? 403
        : result.error.code === 'P0002'
          ? 404
          : 400,
      'Moderation could not be saved. Refresh your access and retry.',
    );
  return json({ saved: true });
};

import { error, json } from '@sveltejs/kit';
import { UUID } from '#lib/validation.js';
export const POST = async ({ locals, request, url }) => {
  if (!locals.user) error(401, 'Sign in required.');
  if (request.headers.get('origin') !== url.origin)
    error(403, 'Invalid request origin.');
  const text = await request.text();
  if (text.length > 4096) error(413, 'Invalid presentation.');
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    error(400, 'Invalid presentation.');
  }
  if (
    !body ||
    !/^\d{1,18}$/.test(body.revision) ||
    !Array.isArray(body.ids) ||
    !body.ids.length ||
    body.ids.length > 20 ||
    body.ids.some((id: unknown) => typeof id !== 'string' || !UUID.test(id))
  )
    error(400, 'Invalid presentation.');
  const result = await locals.supabase.rpc('record_starter_presentation', {
    p_revision: body.revision,
    p_issues: body.ids,
  });
  if (result.error)
    error(409, 'Starter collection changed. Refresh and retry.');
  return json({ saved: true });
};

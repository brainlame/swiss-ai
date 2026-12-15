import { error, json } from '@sveltejs/kit';
import { UUID } from '#lib/validation.js';
export const POST = async ({ locals, params, request, url }) => {
  if (!locals.user) error(401, 'Sign in to save a preference.');
  if (request.headers.get('origin') !== url.origin)
    error(403, 'Invalid request origin.');
  if (!UUID.test(params.id)) error(404, 'Issue unavailable.');
  const text = await request.text();
  if (text.length > 128) error(400, 'Invalid preference.');
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    error(400, 'Invalid preference.');
  }
  if (!body || ![null, 'interested', 'not_interested'].includes(body.value))
    error(400, 'Choose a supported preference.');
  const result = await locals.supabase.rpc('set_issue_interest', {
    p_case: params.id,
    p_value: body.value,
  });
  if (result.error)
    error(
      result.error.code === 'P0002' ? 404 : 503,
      'Preference could not save. Please retry.',
    );
  return json({ saved: true, value: body.value });
};

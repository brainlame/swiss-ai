// Kept as a compatibility URL for operational topic generation, not preference synthesis.
import { DATABASE_URL, OPENROUTER_API_KEY } from '$app/env/private';
import { error, json, isHttpError } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/admin.js';
import { publishTopics } from '#lib/server/topic-synthesis.js';
import { TopicError } from '../../../../../scripts/topic-model.ts';
import type { RequestHandler } from './$types';
export const config = { maxDuration: 300 };
export const GET: RequestHandler = async (event) => {
  await requireAdmin(event);
  const result = await event.locals.supabase.rpc('topic_run_status');
  if (result.error)
    error(
      503,
      'Topic run history could not be loaded. Apply the foundation migrations.',
    );
  return json(result.data, { headers: { 'cache-control': 'no-store' } });
};
export const POST: RequestHandler = async (event) => {
  await requireAdmin(event);
  if (event.request.headers.get('origin') !== event.url.origin)
    error(403, 'Invalid request origin.');
  if ((await event.request.text()).trim())
    error(
      400,
      'Topic generation uses the current database issues; no request data is accepted.',
    );
  try {
    return json(
      await publishTopics(
        { databaseUrl: DATABASE_URL, apiKey: OPENROUTER_API_KEY },
        () => requireAdmin(event),
      ),
    );
  } catch (failure) {
    if (failure instanceof TopicError)
      return json(
        { message: failure.message },
        { status: failure.message.includes('already in progress') ? 409 : 400 },
      );
    if (isHttpError(failure)) throw failure;
    return json(
      {
        message:
          'Topic generation could not complete. Check the server database connection and migrations. Previous topics were preserved.',
      },
      { status: 503 },
    );
  }
};

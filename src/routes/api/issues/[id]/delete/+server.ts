import { json, error } from '@sveltejs/kit';
import { requireAdmin, deleteIssue } from '#lib/server/admin.js';
import { UUID } from '#lib/validation.js';

// Owners delete their own issues from the card menu; admins can delete any.
// begin_delete/finish_delete enforce the same owner-or-admin rule in SQL.
export const POST = async (event) => {
  if (!event.locals.user) error(401, 'Sign in required.');
  if (event.request.headers.get('origin') !== event.url.origin)
    error(403, 'Invalid request origin.');
  if (!UUID.test(event.params.id)) error(400, 'Invalid issue ID.');
  const { data: owns, error: ownershipError } = await event.locals.supabase.rpc(
    'owns_case',
    { p_id: event.params.id },
  );
  if (ownershipError)
    error(503, 'Issue access could not be verified. Please retry.');
  if (owns !== true) await requireAdmin(event);
  const failure = await deleteIssue(event.locals.supabase, event.params.id);
  if (failure)
    return json({ message: failure.message }, { status: failure.status });
  return json({ deleted: true });
};

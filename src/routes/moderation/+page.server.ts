import { requireAdmin } from '#lib/server/admin.js';
import { error } from '@sveltejs/kit';
export const load = async (event) => {
  await requireAdmin(event);
  const kind =
    event.url.searchParams.get('kind') === 'comment' ? 'comment' : 'issue';
  const hidden = event.url.searchParams.get('visibility') !== 'visible';
  const offset = Math.max(
    0,
    Math.min(1000000, Number(event.url.searchParams.get('offset')) || 0),
  );
  const result = await event.locals.supabase.rpc('moderation_items', {
    p_kind: kind,
    p_hidden: hidden,
    p_offset: offset,
  });
  if (result.error) error(503, 'Moderation records could not be loaded.');
  return { ...result.data, kind, hidden, offset };
};

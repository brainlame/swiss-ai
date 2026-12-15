import { error } from '@sveltejs/kit';
import { UUID } from '#lib/validation.js';
// Recheck visibility for every app image request; do not distribute long-lived signed evidence URLs.
export const GET = async ({ params, locals }) => {
  if (!UUID.test(params.id) || !/^\d$/.test(params.order))
    error(404, 'Evidence unavailable.');
  const row = await locals.supabase
    .from('case_screenshots')
    .select('storage_path')
    .eq('case_id', params.id)
    .eq('display_order', Number(params.order))
    .maybeSingle();
  if (row.error || !row.data) error(404, 'Evidence unavailable.');
  const result = await locals.supabase.storage
    .from('screenshots')
    .download(row.data.storage_path);
  if (result.error || !result.data) error(404, 'Evidence unavailable.');
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(result.data.type))
    error(404, 'Evidence unavailable.');
  return new Response(result.data, {
    headers: {
      'content-type': result.data.type,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
};

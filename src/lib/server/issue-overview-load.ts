import type { RequestEvent } from '@sveltejs/kit';
import { browse, constitutions, issueOverview } from '#lib/server/data.js';
export async function loadOverview({
  locals,
  url,
}: Pick<RequestEvent, 'locals' | 'url'>) {
  const [feed, principles, overview] = await Promise.all([
    browse(locals.supabase, url, false, !!locals.user),
    constitutions(locals.supabase),
    issueOverview(locals.supabase),
  ]);
  return {
    ...feed,
    constitutions: principles,
    overview,
    query: url.searchParams.toString(),
    mine: false,
  };
}

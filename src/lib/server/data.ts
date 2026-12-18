import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
import { avatarUrls } from '#lib/server/profiles.js';
import { isAdmin } from '#lib/server/admin.js';
import {
  cardFor,
  discussionVariant,
  myIssuesCard,
  parsePrototype,
  prototypeFor,
} from '#lib/issue-prototypes.js';
import { cardVoteTotals } from '#lib/server/discussion.js';
import { browseParams, rankedParams, UUID } from '#lib/validation.js';
import type { CaseRecord, CaseSummary, Screenshot } from '#lib/types.js';
export function requireUser(event: Pick<RequestEvent, 'locals' | 'url'>) {
  if (!event.locals.user)
    redirect(
      303,
      '/signin?next=' +
        encodeURIComponent(event.url.pathname + event.url.search),
    );
  return event.locals.user;
}
export async function constitutions(db: SupabaseClient) {
  const { data, error: e } = await db
    .from('constitutions')
    .select('number,text,is_sample,title,preview')
    .order('number');
  if (e) error(503, 'Charter articles are unavailable. Please retry.');
  return data;
}
export async function withImages<T extends { id: string }>(
  db: SupabaseClient,
  rows: T[],
) {
  if (!rows.length) return [];
  const { data, error: e } = await db
    .from('case_screenshots')
    .select('case_id,storage_path,display_order')
    .in(
      'case_id',
      rows.map((r) => r.id),
    )
    .order('display_order');
  if (e) error(503, 'Screenshot records could not be loaded.');
  const authors = await db.rpc('case_authors', {
    p_cases: rows.map((row) => row.id),
  });
  if (authors.error)
    error(
      503,
      'Issue authors could not be loaded. Apply the profile migration and retry.',
    );
  const images = data ?? [];
  return avatarUrls(
    db,
    rows.map((r) => ({
      ...r,
      ...(authors.data?.find((author: any) => author.case_id === r.id) ?? {}),
      screenshots: images
        .filter((s) => s.case_id === r.id)
        .map((s) => ({
          ...s,
          url: `/api/issues/${r.id}/evidence/${s.display_order}`,
        })) as Screenshot[],
    })),
  );
}
// Some installations still use the original description and improvement fields.
// Retry only undefined-column errors, using the same RLS-bound client and filters.
const legacyIssueFields =
  'id,constitution_number,description,improvement,created_at,updated_at,status,version,behavior,is_sample';
const currentIssueFields =
  `${legacyIssueFields},title,tags,explanation` as const;
async function readIssueFields<T extends { error: { code: string } | null }>(
  query: (
    fields: typeof currentIssueFields | typeof legacyIssueFields,
  ) => PromiseLike<T>,
) {
  const result = await query(currentIssueFields);
  return result.error?.code === '42703'
    ? await query(legacyIssueFields)
    : result;
}

export async function browse(
  db: SupabaseClient,
  url: URL,
  mine = false,
  signedIn = mine,
) {
  let rows: Omit<CaseSummary, 'screenshots' | 'discussion'>[];
  let revision: string | null = null;
  let topics: { id: string; name: string }[] = [];
  let hasUnclassified = false;
  let rankingTime = '';
  let rankingOffset = 0;
  const pageSize = mine ? 12 : 10;
  if (mine) {
    const { data, error: e } = await readIssueFields((fields) =>
      db
        .rpc('browse_cases', { ...browseParams(url), p_mine: true })
        .select(fields)
        .overrideTypes<typeof rows, { merge: false }>(),
    );
    if (e) error(503, 'Issues could not be loaded. Please retry.');
    rows = (data ?? []) as typeof rows;
    const state = await db.rpc('issue_overview');
    revision = state.data?.revision ?? null;
  } else {
    let params;
    try {
      params = rankedParams(url);
    } catch (e) {
      error(400, (e as Error).message);
    }
    const { data, error: e } = await db.rpc('browse_ranked_issues', params);
    if (e?.code === '40001')
      error(409, 'Issues have changed. Refresh the ranking to load more.');
    if (e) error(503, 'Issues could not be loaded. Please retry.');
    rows = data.items;
    rankingTime = data.asof;
    rankingOffset = data.offset;
    revision = data.revision;
    topics = data.topics;
    hasUnclassified = data.has_unclassified;
  }
  const visible = rows.slice(0, pageSize);
  const last = visible.at(-1);
  const variant = mine
    ? 1
    : (parsePrototype(url.searchParams.get('prototype')) ??
      prototypeFor(url.pathname));
  const card = mine ? myIssuesCard : cardFor(variant);
  const participation = discussionVariant(card);
  let summaries: import('#lib/discussion.js').Discussion[] = [];
  let interests: Record<string, string> = {};
  if (participation) {
    const result = await db.rpc('prototype_discussions', {
      p_cases: visible.map((r) => r.id),
      p_variant: participation,
    });
    if (result.error)
      error(
        503,
        'Participation could not load. Apply the prototype migration and retry.',
      );
    summaries = await avatarUrls(db, result.data);
    summaries = await cardVoteTotals(db, summaries, participation);
  }
  // Every All Issues card has the private Interested / Not interested menu.
  // A failed lookup leaves the menu unselected rather than blocking the list.
  // Ownership (for Edit/Delete in that menu) uses the existing owns_case
  // check for the ten visible issues; My Issues rows are always the viewer's.
  let owned = new Set<string>(mine ? visible.map((r) => r.id) : []);
  if (!mine && signedIn && visible.length) {
    const ids = visible.map((r) => r.id);
    const [interestResult, ownership] = await Promise.all([
      db.rpc('issue_interests', { p_cases: ids }),
      Promise.all(ids.map((id) => db.rpc('owns_case', { p_id: id }))),
    ]);
    if (!interestResult.error) interests = interestResult.data ?? {};
    owned = new Set(ids.filter((_, i) => ownership[i].data === true));
  }

  let evidence: {
    case_id: string;
    transcript: import('#lib/chat-evidence.js').Transcript;
  }[] = [];
  if (card.conversation !== 'none') {
    const result = await db.rpc('prototype_evidence', {
      p_cases: visible.map((row) => row.id),
    });
    if (result.error)
      error(
        503,
        'Conversation previews could not load. Apply the preview migration and retry.',
      );
    evidence = result.data;
  }
  return {
    items: await withImages(
      db,
      visible.map((row) => ({
        ...row,
        ...(card.conversation !== 'none'
          ? {
              conversation_preview:
                evidence.find((e) => e.case_id === row.id)?.transcript ?? [],
            }
          : {}),
        discussion: summaries?.find((s) => s.case_id === row.id) ?? null,
        owned: owned.has(row.id),
      })),
    ),
    variant,
    interests,
    hasMore: rows.length > pageSize,
    isAdmin: !mine && (await isAdmin(db)),
    revision,
    topics,
    hasUnclassified,
    nextCursor:
      !mine && last && rows.length > pageSize
        ? {
            offset: rankingOffset + pageSize,
            asof: rankingTime,
            revision: revision!,
          }
        : null,
  };
}
export async function getCase(
  db: SupabaseClient,
  id: string,
  owner = false,
  allowDeleting = false,
) {
  if (!UUID.test(id)) error(404, 'Issue not found.');
  if (owner) {
    const { data, error: e } = await db.rpc('owns_case', { p_id: id });
    if (e || !data) error(403, 'Only the owner can manage this issue.');
  }
  const { data, error: e } = await readIssueFields((fields) =>
    db
      .from('cases')
      .select(`${fields},chat_prompt,chat_response,transcript` as const)
      .eq('id', id)
      .maybeSingle()
      .overrideTypes<Omit<CaseRecord, 'screenshots'>, { merge: false }>(),
  );
  if (e) error(503, 'Issue could not be loaded.');
  if (
    !data ||
    (!owner &&
      data.status !== 'published' &&
      !(allowDeleting && ['deleting', 'hidden'].includes(data.status)))
  )
    error(404, 'This issue is unavailable.');
  return (await withImages(db, [data]))[0] as CaseRecord;
}
export async function cleanup(
  db: SupabaseClient,
  id: string,
  candidates: string[],
) {
  const { data, error: e } = await db.rpc('pending_paths', { p_case: id });
  if (e) return false;
  const paths = (data ?? []).filter((p: string) => candidates.includes(p));
  if (paths.length) {
    const { error: e } = await db.storage.from('screenshots').remove(paths);
    if (e) return false;
  }
  const { error: p } = await db.rpc('prune_uploads', { p_id: id });
  return !p;
}

// Aggregate public rows only; a visualization outage must not hide the feed.
export async function issueOverview(
  db: SupabaseClient,
): Promise<import('#lib/issue-overview.js').IssueOverview | null> {
  const { data, error } = await db.rpc('issue_overview');
  return error ? null : data;
}

// The issue's topic category (the same topics used as All Issues filters).
// Issues awaiting synthesis have none; a failed lookup just omits the topic.
export async function issueTopic(
  db: SupabaseClient,
  id: string,
): Promise<{ id: string; name: string } | null> {
  const { data: assignment, error: assignmentError } = await db
    .from('issue_topic_assignments')
    .select('topic_id')
    .eq('issue_id', id)
    .maybeSingle();
  if (assignmentError || !assignment?.topic_id) return null;
  const { data: topic, error: topicError } = await db
    .from('issue_topics')
    .select('id,name')
    .eq('id', assignment.topic_id)
    .maybeSingle();
  return topicError || !topic ? null : (topic as { id: string; name: string });
}

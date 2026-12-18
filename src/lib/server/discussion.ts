import { avatarUrls } from '#lib/server/profiles.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Discussion } from '#lib/discussion.js';
// A missing migration/outage must not take down public case browsing.
export async function discussions(
  db: SupabaseClient,
  ids: string[],
): Promise<Discussion[] | null> {
  if (!ids.length) return [];
  const { data, error } = await db.rpc('case_discussions', { p_cases: ids });
  if (error) return null;
  return avatarUrls(
    db,
    (data as Discussion[]).map((item) => {
      const total_votes = item.total_votes ?? item.upvotes + item.downvotes;
      const total_comments =
        item.total_comments ??
        item.comment_count +
          item.threads.wanted.comment_count +
          item.threads.unwanted.comment_count;
      return {
        ...item,
        total_votes,
        total_comments,
        upvotes: item.can_view_results ? item.upvotes : 0,
        downvotes: item.can_view_results ? item.downvotes : 0,
      };
    }),
  );
}

// Personal prototypes (P1–P4) hide vote totals until the viewer votes. Once
// they have voted, show the same canonical totals as the issue detail page.
// One batched lookup; on failure the cards keep their hidden totals.
export async function withVoterTotals(
  db: SupabaseClient,
  items: Discussion[],
): Promise<Discussion[]> {
  const voted = items.filter((item) => item?.my_vote);
  if (!voted.length) return items;
  const { data, error } = await db.rpc('case_discussions', {
    p_cases: voted.map((item) => item.case_id),
  });
  if (error || !Array.isArray(data)) return items;
  const totals = new Map((data as Discussion[]).map((d) => [d.case_id, d]));
  return items.map((item) => {
    const canonical = item?.my_vote ? totals.get(item.case_id) : undefined;
    if (!canonical?.can_view_results) return item;
    return {
      ...item,
      upvotes: canonical.upvotes,
      downvotes: canonical.downvotes,
      total_votes:
        canonical.total_votes ?? canonical.upvotes + canonical.downvotes,
      can_view_results: true,
    };
  });
}

// All Issues cards hide vote totals until the viewer has voted. Shared-thread
// cards (SQL variant 2) receive public totals, so they are removed here for
// viewers without a ballot; personal cards (variant 3) receive none, so voters
// get the canonical totals added.
export async function cardVoteTotals(
  db: SupabaseClient,
  items: Discussion[],
  variant: 2 | 3,
): Promise<Discussion[]> {
  if (variant === 3) return withVoterTotals(db, items);
  return items.map((item) =>
    item && !item.my_vote
      ? {
          ...item,
          upvotes: 0,
          downvotes: 0,
          total_votes: 0,
          can_view_results: false,
        }
      : item,
  );
}

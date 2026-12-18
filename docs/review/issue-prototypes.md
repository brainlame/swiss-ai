# All Issues prototypes

| Prototype | URL          | Card shows                                                       |
| --------- | ------------ | ---------------------------------------------------------------- |
| 1         | `/issues`    | Title, tags, last exchange; vote, then own comments              |
| 2         | `/issues/p2` | Title, collapsible last exchange (open); vote, then own comments |
| 3         | `/issues/p3` | Title, description, collapsible last exchange (closed), vote     |
| 4         | `/issues/p4` | Title, tags, description, vote                                   |
| 5         | `/issues/p5` | Title only                                                       |
| 6         | `/issues/p6` | Title, tags, description, vote and shared comments               |

Every card also has the **•••** menu (private Interested / Not interested; **Edit issue** for the owner; **Delete issue** for the owner or an admin). On every card the vote totals appear only once the viewer has voted; for P6 the server removes them for viewers without a ballot.

Retired: P7 (description heading) and P8 (Interested / Not interested, now the card menu). `/issues/p7` and `/issues/p8` redirect to `/issues`, keeping search, topic and sort.

Personal comment/evidence details: [current extensions](personal-comments-and-conversations.md).

All routes use one overview and shared issue records. Issue previews omit the contributor name/avatar and submission date; those remain on the canonical detail page. The selector preserves search/topic/sort while dropping pagination cursors. Search, topic filtering, ranking and page boundaries still execute in the database. Main navigation remains `/issues`. No prototype identifier is stored with contributions. No new AI calls, recommendations, or likes implementation was introduced; the existing app currently has no separate like UI to reuse. Canonical issue detail presentation and contribution permissions are unchanged.

## Implementation decisions

- `CaseList` accepts the server-derived prototype and passes its `IssueCard` config to `IssueSummary`, which composes moderation actions, `CaseDiscussion`/`CommentThread`, and the `IssueMenu`. The card description is the issue's explanation, falling back to the legacy `cases.description` and `cases.improvement`. Headings use escaped Svelte interpolation, a bounded excerpt and a three-line visual clamp.
- P5 does not query discussion RPCs or download comment previews. P1–P4 read the viewer's ballot (SQL variant 3); P1 and P2 also show bounded own-comment pages, while P3 and P4 render no comment section. P6 batches current-page aggregates and five initial roots in one RPC (maximum 12 issue IDs), not sequential requests per card. Subsequent five-item comment responses wrap the canonical, bounded ten-item SQL page, retaining its permission, ordering and cursor checks. No complete thread is downloaded in advance.
- P6's SQL variant still returns public aggregates, but `cardVoteTotals()` removes them on the server for viewers without a ballot, so cards never receive totals before voting. Existing canonical detail RPC masking remains in place; voter identities are never returned.
- In P1 and P2, explanation visibility is component state, opened only by a successful ballot mutation during this visit. Refreshing or receiving saved ballots does not open it. The existing comment form validates text, preserves failures, blocks duplicate clicks and reuses an idempotent comment ID. It posts a normal shared root comment. Success clears and unmounts the input while keeping saved own comments visible; older comments are never rewritten when votes change. Withdrawing the ballot closes the optional composer.
- Card-menu preferences (formerly P8) are private records with `(user_id, case_id)` uniqueness, strict values, Auth/issue foreign keys and cascade cleanup. Ordinary table access is revoked and RLS enabled. Narrow owner-bound RPCs use `auth.uid()`; no API accepts another account ID. No totals, ranking effects, or prototype-origin analytics are stored. The native disclosure supports arrows/Home/End, Escape with focus return, focus/outside dismissal and 44px targets. Saving has pending, success and retry states.
- Detail links carry a validated local `returnTo` parameter. Only the six exact overview paths and existing My Issues destination are accepted; external/protocol-relative/other routes fall back to `/issues`. Existing SvelteKit snapshots preserve loaded pages and scroll, scoped to pathname, query, account and current admin status. Explicit return and browser Back reuse the same history entry. If the feed revision changed, the loaded window is rebuilt from fresh authorized pages before restoring scroll. Cached moderated content is never restored; a concurrent-change or network failure offers a refresh.
- Direct issue URLs without context return to `/issues`. The explicit `p2`–`p8` static routes take precedence over the dynamic UUID detail route. No detail pages are duplicated.

## Numbering and stable implementations

`prototypeOptions` in `src/lib/issue-prototypes.ts` is the single ordered menu/URL mapping, and each entry's `IssueCard` decides what its cards show and load. `discussionVariant()` maps a card's participation to the existing `prototype_discussions` SQL variants (2 public, 3 personal); SQL variants 6–8 remain valid but are no longer requested. No migration is required. Detail discussion requests without a prototype remain unchanged. My Issues explicitly retains its minimalist layout.

## Setup

Apply `supabase/migrations/20261215020000_issue_prototypes.sql` after all preceding migrations, using `supabase db push` or the Supabase SQL editor. Then deploy the app. No environment variables or external service setup are added. SQL remains authoritative; Prisma describes `IssueInterest` and its relations/index, while RPC permissions, RLS and value checks live in SQL.

Testing uses synthetic accounts/issues and rolled-back transactions. See `VERIFICATION.md` for checks actually run. No production participant records are created or modified by implementation/testing.

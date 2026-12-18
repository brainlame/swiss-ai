# Issue previews and comment votes

Issue previews show the contributor's preferred behavior once, an existing response classification, author initials/avatar, date, and a centered **View issue** action. They omit vote/comment counts, sample badges and article numbers. The complete description and evidence remain on the stable issue detail page. Search, sorting, topics, pagination, ownership and moderation are unchanged.

Participant-facing classification and voting controls now use **Wanted behavior** / **Unwanted behavior**, including submission, editing, tutorial copy and validation messages. Internal `good`/`bad` values and historical data are preserved.

Comments and replies have no label selector. A green up-thumb or red down-thumb shows the author's current issue vote. Its information button opens “This user voted wanted behavior.” or “This user voted unwanted behavior.” A missing or withdrawn ballot shows **No vote**, never a fabricated judgment. Changing a vote updates all the author's displayed comments and replies without collapsing expanded threads or discarding loaded pages. Other readers receive current alignment on their next discussion fetch.

Comment alignment is public to thread readers, including visitors who have not voted. Aggregate result visibility still follows the existing voter/admin rule. Public responses include no account IDs, email addresses or voter lists. Hidden comment text and alignment remain redacted. Historical stored comment labels are preserved, excluded from public serialization, and ignored by the UI; new website requests cannot select them.

## Setup

Apply `supabase/migrations/20261215010000_current_comment_vote.sql` using `supabase db push` or the Supabase SQL editor, then deploy the app. This changes one private SQL function and its grants; there are no new tables, data rewrites or environment variables. Prisma documents the retained legacy field. Application database operations continue to use the authenticated Supabase SDK.

## Verification

Passed 148 unit tests, 55 disposable PostgreSQL integration tests, 120 targeted browser scenarios across five widths and both themes, formatting, Svelte/TypeScript checks, Prisma validation and a production build. Four hosted Supabase tests were skipped; no production participant data was modified. See `VERIFICATION.md` for exact coverage and the unrelated starter-section UI limitation found during broader exploration.

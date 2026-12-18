# Personal comments and conversation variants

| Route        | Overview card                                     |
| ------------ | ------------------------------------------------- |
| `/issues/p3` | Vote then comment, with persistent own comments   |
| `/issues/p4` | Attached conversation plus personal participation |
| `/issues/p2` | Conversation and a hardcoded title                |
| `/issues`    | Conversation and one to three hardcoded tags      |

All eight routes are available in the shared prototype selector. Search, topics, sorting, pagination, account permissions and canonical detail pages are shared. Return-location validation includes the three new routes. No new issue-form fields or AI calls were added.

## Personal comments

P1–P4 use the existing voting, composer, comment rendering and owner-deletion controls. The optional composer still opens after a successful current-visit vote action and clears/closes after posting. **The posted comment stays visible**, along with earlier comments by the same participant, including after reload. Older own replies are listed as personal comments without expanding another person’s thread. Changing a vote updates badges without changing saved comment text.

Personal summaries and ten-item cursor pages join private comment ownership to the current verified `auth.uid()`. The server returns only that account’s comments, including for admin accounts. Anonymous callers receive no personal comment history. Hidden comment text stays redacted; hidden/deleted issues are unavailable. The personal preview does not offer reply expansion, and parent-based requests are rejected, so it never downloads someone else’s thread. The ordinary issue detail and P6 threads remain shared and unchanged.

## Evidence and sample editorial data

P1, P2 and P4 reuse the same read-only bubble component as issue detail. A bounded batch RPC returns only the last two attached transcript messages, or the legacy prompt/response pair; it never downloads the full transcript for the overview. The evidence is the issue’s saved attachment, not an unselected portion of its original chat. Screenshot-only historical issues show a neutral no-conversation message and retain their full evidence on detail.

`src/lib/prototype-editorial.ts` contains explicit titles and 1–3 tags for the 57 currently published issues reviewed during implementation. The constants were authored from public descriptions using a read-only app credential; no production records were modified. P2 uses only the title export; P1 uses only the tags export. These strings are display data, separate from citizen submissions and navigation topics, and are not presented as AI output. Add a new issue UUID to that file to customize its examples. Future/unmapped issues have the neutral hardcoded fallbacks “An AI response to discuss” and “AI behavior”. No runtime classification or model request is used.

## Setup

Apply `supabase/migrations/20261215030000_personal_comments_and_previews.sql` after the preceding migrations, using `supabase db push` or the Supabase SQL editor, then deploy. It adds bounded owner-only comment and last-exchange RPCs and wraps the existing prototype discussion function, preserving the full-participation layout (now P6). The former base function is moved private and execution revoked for ordinary accounts. There are no new tables or columns, so the Prisma data model does not change. No new environment variables are needed.

See `VERIFICATION.md` for completed checks and deployment limits. Testing uses disposable synthetic records; no participant data was modified for tests.

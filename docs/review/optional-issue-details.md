# Optional issue details

The create/edit form now has one required behavior choice and three optional details:

- **Title** — up to 120 characters.
- **What happened, and what would you prefer?** — one combined explanation, up to 25,000 characters. The limit accommodates both historical 10,000-character fields without truncating their contents.
- **Tags** — up to three comma-separated tags, each 1–30 characters; blank trailing entries are ignored and duplicate tags are rejected with a useful error.

A valid selected conversation and Wanted/Unwanted behavior remain required for new issues. All three optional fields can be omitted, blank or cleared on edit. An issue with no optional text still has evidence, judgments and comments; empty detail sections are not fabricated. Titles appear on the canonical detail heading, and submitted tags appear on detail. Prototype-specific title/tag cards use only submitted values: missing titles show “Untitled issue” and absent tags are omitted. Other text-based cards use the combined explanation with a neutral evidence fallback if it is empty.

## Conversation selection

The read-only Attached conversation section contains an inline **Choose messages to include** button and the included message count. It opens the same continuous exchange picker. Continuing returns the attachment to the form while preserving explanation, title, tags, behavior and the temporary chat context. Back from the picker without confirming retains the original attachment. Published evidence stays immutable; editing an existing issue cannot change its saved conversation. All controls use the existing mobile spacing and keyboard/touch targets.

## Data and compatibility

Apply `supabase/migrations/20261217010000_optional_issue_details.sql` before deploying this app, after all earlier migrations. It adds `title`, `tags`, and `explanation` to cases, checked at the database boundary, with matching Prisma fields. No new environment variables are needed. The follow-up `20261217020000_saved_issue_metadata.sql` backfills historical null explanations with `description + "\n" + improvement` (no added labels or whitespace changes). Original source columns, timestamps, versions and evidence remain unchanged. Modern explanations, even explicitly empty ones, are preserved. The combined editor uses the same exact historical fallback. When the owner explicitly saves, the combined explanation becomes the public representation and old columns are cleared, so removed text is not still exposed through legacy public fields.

The new owner-bound `save_issue` RPC preserves verified authentication, immutable transcript checks, optimistic version conflicts, transactional creation/ownership and same-ID retry behavior. The legacy `save_case` contract remains available with its original required-field checks; a deliberate legacy-client edit synchronizes the combined explanation from its two saved fields. Direct ordinary writes to the table remain disallowed. No ownership/account identifier fields are added to public responses.

The existing database search functions and trigram index now search combined explanations, titles and tags, with legacy fallback. Filtering/sorting and pagination still happen in SQL. No client dataset filtering or new AI calls were introduced. Topic snapshot fingerprints include the new text so stale approvals cannot publish. Existing filtering applies to optional plaintext, and an empty proposed-improvement slot is supported. Automatic grouping still never sends transcripts: an evidence-only issue with no meaningful optional text requires a reviewed sanitized representation before grouping, and failed validation preserves prior published topics.

The tutorial describes the optional explanation/title/tags and the inline selection control. Browser and database tests use synthetic records. See `VERIFICATION.md` for actual coverage and deployment limits.

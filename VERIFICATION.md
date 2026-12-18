# Trending issues and live overview — 2026-11-04

All Issues now shows the ten highest-upvoted published issues, with **Load more** appending ten at a time. Downvotes are not subtracted. Creation time and unique issue ID break equal-score ties. Search and constitution filters execute in SQL and preserve that ranking; My Issues retains its date sort and 12-row pages.

Two theme-aware graphics sit above the filters/feed: clickable constitution bubbles and a wanted/unwanted/unclassified behavior ring. They summarize all published issues, including those beyond the loaded pages, and exclude unfinished/deleting rows. Labels, visible counts, keyboard links and 44px minimum bubble targets accompany the graphics. Empty data and failed updates have explicit states; failures retain the last counts.

The additive migration adds transactional upvote counters, partial rank indexes, bounded invoker RPCs, and a read-only global revision row. Only that identity-free revision row is added to the Realtime publication. Individual ballots, owners, emails and conversation content are not replicated. Private triggers maintain counters; vote writes serialize on the case to avoid lock upgrades. Counter changes preserve issue edit versions/timestamps. Stale rank cursors return a conflict so the user can refresh without silently skipping or repeating issues. Background updates keep typed comments intact; feed reordering is explicit.

The overview refreshes on Realtime signals, focus/reconnection, and a ten-second fallback while visible. Requests are debounced, timed out and cancelled on unmount. A reactive refresh loop found during browser testing was fixed by limiting the refresh effect to its intended inputs; older aggregate responses cannot overwrite newer data.

Verified locally:

- Formatting/whitespace and Svelte/TypeScript checks pass with zero errors/warnings; Prisma schema validation passes.
- 91 unit tests pass, including complete/invalid ranking cursors and safe integer boundaries.
- 23 direct PostgreSQL tests pass, including counterexample downvote totals, tied-score pagination, search/filtering, safe public projections, hidden rows, counter/revision spoofing denials, idempotent vote changes, stale cursors, publish/edit/delete totals, and four simultaneous voters without lost increments/deadlocks. Existing Auth/ownership/Storage/issue/discussion regressions pass.
- All five migrations install successfully into a fresh disposable PostgreSQL 18.6 database. Only `public.issue_feed_state` is present in its Realtime publication. Supabase CLI 3 advisors report no issues on that isolated installation.
- All 96 browser scenarios were exercised across desktop/mobile and light/dark. The main run passed 95; one dark-mode recovery check timed out. That exact scenario then passed three consecutive traced reruns. The new scenarios cover ten-item pages, public API anonymity, live publishing/reclassification/deletion, keyboard circle filtering, global counts under filters, cursor conflicts, error retention/retry, and polling with unavailable Realtime.
- Node and Vercel production builds pass. An anonymous query against the clean installation returns zero issues and eleven zero-count constitution buckets. Visual review covers the overview in desktop/mobile and both themes. Physical phones are emulated.

Browser transport caveat: the new Realtime tests simulate the SDK WebSocket protocol; aggregate reads and outside-browser fixture mutations use real PostgreSQL. The optional real Supabase integration suite still has four skipped tests because isolated administrator credentials are not configured. Hosted Realtime delivery, email delivery and deployment were not exercised.

Before deploying, apply `supabase/migrations/20261104213249_trending_issues_and_live_overview.sql` after any unapplied older migrations. Verify `issue_feed_state` is enabled under the project's `supabase_realtime` publication (the migration enables it when that publication exists). No new environment variables are needed. This update has not modified hosted citizen data or been deployed.

---

# Editorial UI refresh — 2026-10-30

The selected direction is warm editorial: blue/white and blue/slate themes, serif page headings, generous spacing, simple line icons, and concise guidance.

- Replaced the homepage’s lengthy walkthrough and duplicate navigation guide with an illustrated hero and a three-step visual workflow. Removed repeated Chatbot links from the read-only constitution cards. All 11 sample statements and their pending-policy status remain visible.
- Added a small conversation illustration, search/community icons, and illustrated proposal callouts to the issue feed. Cards show one description excerpt rather than repeating the same passage. Open issue sits at the bottom right.
- Shortened copy in authentication, chat, selection, hints, evidence, submission, editing, detail, voting, and comments. Required input labels are now “Proposed change” and “Constitution.” Privacy guidance, public-comment notices, simulation warnings, and read-only evidence remain explicit.
- Graphics use local inline SVGs and theme variables, with decorative images hidden from assistive technology. No external image service, font download, or new dependency is needed. Native controls, visible focus, voting states, and existing interaction behavior are retained.

Verification: formatting and whitespace checks pass; Svelte/TypeScript reports zero errors or warnings; 89 unit tests pass; production Node and Vercel builds pass. All 80 browser scenarios were exercised across desktop/mobile and light/dark. The first run passed 72 scenarios; eight failed solely because two assertions still expected the previous copy. After updating those assertions, all 16 affected/rechecked scenarios passed, covering the eight failures plus homepage and vote regressions after final spacing changes. Browser coverage includes authentication, issue CRUD, conversation selection/restoration, public browsing and pagination, votes, comments/replies, keyboard navigation, and safe rendering. Visual review covered the homepage, visual workflow, issue cards, form, and themes; phone viewports are emulated.

No database, authentication, environment, or hosted-service setup changes are needed for this UI update. No hosted citizen data or deployment was changed. Existing external setup notes below still apply.

---

# Continuous selections and issue terminology — 2026-10-29

This update adds a continuous conversation selector and renames the public product terminology from cases to issues. The selector starts with the latest complete exchange and lets users choose the first and last exchange, with every message between them included. Select all remains available. Highlighted messages are frozen as read-only issue evidence.

The user chose full-chat restoration. Back to chat in the attached-conversation area restores all messages, the selected range, and any unsent chat draft. Returning to the issue form keeps description, proposal, constitution and behavior fields. Only the chosen section is submitted; unselected context stays in temporary browser memory. Leaving the Chatbot/form workflow, signing out, refreshing, or completing submission clears that context. Existing saved evidence remains immutable. A changed attachment receives a new submission ID while unchanged retries preserve the ID.

Canonical pages are `/issues`, `/issues/[id]`, `/issues/[id]/edit`, and `/my-issues`, with `/api/issues` for browsing/discussion. Old `/cases` and `/my-cases` links redirect with query parameters, and old API endpoints remain compatible. SQL tables/RPCs and Prisma names remain unchanged to preserve existing data and permissions. No new migration or environment variable is needed.

Verification for this update passed: 89 unit tests, 17 isolated PostgreSQL tests, and all 80 browser scenarios across desktop/mobile light/dark, including continuous selection, full-chat/draft restoration, route/API compatibility, and the existing authentication/chatbot/issue CRUD/discussion regressions. Formatting, TypeScript/Svelte (zero errors or warnings), Prisma validation, and Node/Vercel production builds also passed. Visual inspection covered the selection controls and highlights in normal and compact viewports. Four optional real hosted-Supabase integration tests remain skipped because isolated administrator credentials are not provided. No hosted data or deployment has been changed.

---

# Voting and comments update — 2026-10-29

All Cases now uses wider reading cards modeled on the supplied reference: a green/red results bar, Upvote/Downvote buttons with selected states, a public comment box, two anonymous comment previews, expandable threads, and Open case at the bottom right. The detail page shares the same voting/discussion component. Upvotes highlight useful cases; they do not approve constitutional changes or classify model behavior.

Comments show Anonymous and relative timestamps. Signed-in users can post comments/replies, switch or remove a vote, and delete their own comments with confirmation. Deleting a parent preserves its replies. Replies to replies join the root thread. New replies appear immediately even when older reply pages remain unloaded. Comment/reply pagination is bounded in SQL with stable timestamp/ID cursors and client deduplication. Dynamic case links do not hover-prefetch stale discussions.

The additive migration `supabase/migrations/20261029155023_case_votes_and_comments.sql` creates public comments and private ballot/ownership tables with RLS and restricted transactional RPCs. It preserves existing accounts, cases, evidence and author anonymity. Prisma documents the same structure. Application requests use the existing Supabase SDK and verified SSR authentication. No new environment variables are required.

## Current verification

- Formatting and Git whitespace checks pass; Svelte/TypeScript reports zero errors/warnings; Prisma validation passes.
- 86 unit tests pass, including comment/vote validation, relative times, deduplication, same-origin/authentication checks, payload limits and API permissions.
- 17 isolated PostgreSQL tests pass, including the previous case/evidence suite plus voting, anonymous read responses, private ownership/ballot protection, idempotency, comment validation, cross-case/deep-thread rejection, author-only deletion, tombstones, tied-time root/reply pagination, hidden-case access and deletion cascades.
- All 68 browser scenarios pass in Chromium across desktop/mobile and light/dark, including existing authentication/chatbot/case management and new discussion workflows. Unlike the older run below, the standard Playwright runner was used successfully. It covers public previews, comment/reply expansion and pagination, vote switching/removal and persistence, safe text, failed-post recovery, cross-page freshness, confirmed deletion and immediate replies in long threads.
- Adapter-node and adapter-vercel production builds pass. Browser fixtures use a loopback-only SDK transport backed by real PostgreSQL; email delivery and file transport remain simulated.
- Visual inspection covered the case cards, comments and replies in mobile/desktop and light/dark. Physical phone keyboards and safe-area insets remain emulated.

## Remaining external setup

Apply the new discussion migration before deploying. Apply any earlier unapplied migration first; the conversation-only app requires the preceding `20261023000453_conversation_cases_and_email_codes.sql`. Full setup is in README. No hosted migrations, live votes/comments, emails or deployment were created during this work. No production fixtures were added.

The optional real Supabase Auth/PostgREST/Storage tests remain skipped (4 tests; no isolated-project administrator credentials). SQL/RLS checks ran against a fresh local database with all four migrations. A read-only hosted advisory scan still reports pre-existing private deny-all tables and intentionally exposed restricted security-definer RPCs; this is not a post-deployment certification. Relevant guidance: [RLS with no policy](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [security-definer functions](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable).

The earlier email-provider setup and password-login limitations documented below still apply. Formal moderation/review workflows, notifications and model training remain outside this update.

---

# Verification and delivery — 2026-10-22

Implemented in the existing workspace without changing accounts or hosted citizen data:

- One email-code sign-in/signup UI, six-digit string input, cooldown/change-email/error states, SSR cookies and verified protected operations. Password form actions are removed; old password/signup URLs redirect to the code flow.
- Home / Chatbot / All Cases bottom tabs at every width, with icons, active states, keyboard focus and mobile safe-area spacing. Separate account controls and retained sun/moon toggle.
- New case entry only from Chatbot. Full conversation snapshot freezes before navigation, is read-only on the form/detail/edit pages, and is saved atomically with required good/bad classification. No new screenshot creation/upload flow. Historical evidence and unclassified rows are preserved.
- Updated homepage, authoritative SQL migration, consistent Prisma schema, code-email templates and local Auth configuration. Browse responses omit large transcript/proposal bodies.

## Completed checks

| Check                                         | Result                                                                           |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| Prettier formatting and Git whitespace checks | Passed                                                                           |
| Svelte / TypeScript checks                    | Zero errors or warnings                                                          |
| Prisma schema validation                      | Passed                                                                           |
| Unit tests                                    | 78 passed                                                                        |
| Fresh database installation                   | Bootstrap plus all 3 migrations applied successfully to isolated PostgreSQL 18.6 |
| Direct SQL permissions/integration tests      | 10 passed; real roles, constraints, RPCs, ownership and Storage RLS              |
| Browser scenarios                             | 48 passed: 12 scenarios × desktop/mobile × light/dark                            |
| Production adapter-node build                 | Passed                                                                           |
| Production adapter-vercel build               | Passed; `.vercel/output` generated                                               |

The PostgreSQL tests use rolled-back fixtures and separate anonymous/owner/other roles. They exercise required transcript/classification/text boundaries; old RPC retirement; atomic creation/idempotent retries; public anonymity; immutable evidence; versioned edits; historical screenshots/classifications; search/filter/order/keyset pagination; case and screenshot mutation rejection; full deletion cleanup; and restricted password-hook execution.

Browser scenarios exercised existing-user and new-user OTP sessions, leading zeros and code-input attributes, wrong/expired-code messages, delivery errors, resend cooldown, changing email, session persistence/signout, intended-page returns, retired routes, keyboard tabs/account/dialogs, theme persistence, desktop/mobile overflow and compact keyboard viewport, 50 hints, full multi-turn capture, safe text/read-only rendering, failed-save preservation/retry, screenshot-free publication, classification display/editing, public detail, historical evidence enlargement, another user’s denied edit, deletion, search/filter/sort/load-more and retry states. Extra compact-layout checks were run after spacing adjustments.

**Browser execution caveat:** the standard Playwright runner stalled during worker teardown in this environment after a failed scenario. The final passing run executed the checked-in Playwright scenario bodies and assertions through a standalone harness against the same local app and SDK fixture, using matching Chromium 156. It did not use hosted citizen data. Browser artifacts are in ignored `test-results/otp-standalone-*` folders. The normal `npm run test:e2e` configuration remains supplied for standard environments.

Visual inspection covered the homepage, chat, compact chat, code entry, case form and detail screens. Physical mobile keyboards and actual safe-area insets were emulated rather than tested on a phone.

## External configuration and unverified hosted checks

No deployment, hosted migration application or Auth configuration change was performed. The new migration retires RPCs used by older app versions, so apply it together with deploying this version. Exact instructions are in `README.md`.

1. Apply `supabase/migrations/20261023000453_conversation_cases_and_email_codes.sql` to an existing installation that already has the previous two migrations.
2. Configure hosted Email OTP length 6, expiry 600 seconds, send interval 60 seconds, signup/confirmations enabled, and install `supabase/templates/email-code.html` in both Magic Link and Confirm signup templates. Configure production SMTP and rate limits.
3. On Teams/Enterprise, activate the supplied Password Verification Attempt hook and verify that a known old password is rejected while emailed codes still work. On Free/Pro, existing passwords remain usable through the direct Auth API; the email provider has no separate supported password-off switch preserving OTP. Removing the UI does not disable those credentials or password-management endpoints.
4. Deploy with the existing public environment variables and verify real email delivery for an existing and a new address. Preserve historical Storage housekeeping configuration as needed.

The optional real Supabase Auth/PostgREST/Storage suite has **4 skipped tests**, because isolated-project administrator credentials were not supplied. Actual hosted SMTP/code delivery, hosted hook activation/password rejection, and full local Supabase Docker-stack startup were not verified. The checked-in local configuration follows current official documentation, but still requires a running stack to exercise actual Auth transport.

A read-only hosted security advisory scan was performed before migration delivery. It flagged the existing private tables with RLS/no policies (intentional deny-all access), public/owner RPCs using security-definer functions (intentional private-owner/Storage access with explicit auth checks, fixed search paths and restricted grants), and disabled leaked-password protection. These are not a post-migration hosted security certification. The new RPC and hook grants/denials were verified in the isolated SQL suite.

## Admin moderation — 2026-11-22

Implemented private, developer-managed admin membership, guarded aggregate vote visibility, confirmed single-issue deletion on All Issues and detail pages, and the disabled admin-only **Synthesize cases** button above filters. Signup is unchanged; no initial admin is seeded. The SQL migration is authoritative and Prisma includes the private membership model.

Verified with disposable local PostgreSQL data:

- Applied the bootstrap and every SQL migration, including `20261122160000_admin_moderation.sql`, to a fresh database successfully.
- 36 integration tests passed; 4 optional hosted Supabase tests skipped because isolated-project credentials were not configured. Tests use actual PostgreSQL roles and Storage RLS, with fixture Auth/Storage schemas.
- Admin integration tests cover denied membership reads/writes and raw-counter reads, ignored user-editable role metadata, missing/ambiguous account lookup, idempotent grants/revocations, same-session revocation, aggregate reads without new ballots, ordinary admin voting, denied non-owner deletion, staged cleanup and revoked Storage access, dependent-record cleanup, shared-topic/principle/account preservation, deletion retries and duplicate requests, feed invalidation, and retained owner deletion permissions.
- Svelte/TypeScript: zero errors/warnings. Prisma validation passed. 115 unit tests passed, including endpoint authentication, fresh authorization, forged-origin denial and failure reporting. Production adapter-node build passed.
- 16 browser scenarios passed: four checked-in admin scenarios across desktop/mobile and light/dark using the standalone harness in ignored `test-results/admin-standalone/`. This reuses the actual scenario bodies and Playwright assertions against the local app and SQL-backed SDK fixture. The standard runner again stalled at worker teardown; its completed desktop/mobile scenarios passed, but it did not finish cleanly. The standalone run completed normally.
- Browser coverage includes normal/admin controls and immediate revocation, no ballot created by viewing counts, inert disabled synthesis button, confirmation/cancellation, failure/retry, image-cleanup failure and detail retry, successful redirects, refreshed totals, filtered search/topic/sort pagination after deletion, no duplicate/missing issue entries, keyboard Enter/Escape confirmation, and mobile overflow. Screenshots of desktop/light and mobile/dark confirmation dialogs were visually inspected.
- Feature files pass Prettier. Repository-wide formatting check still reports existing formatting in `CommentThread.svelte`, the homepage and chatbot page; Git whitespace check reports an existing homepage EOF blank line. Those unrelated edits were preserved.

No hosted migrations, account-role changes, deployments, citizen-data deletion, or OpenRouter calls were performed. Apply the admin migration and designate a selected existing account using the README commands. Actual hosted Auth/PostgREST/Storage transport remains an external smoke check; browser Auth and file transport are simulated. No audit-logging mechanism existed in the application to extend.

## Admin topic synthesis — 2026-11-23

The admin button now opens a reviewed-file dialog and publishes through the shared CLI synthesis engine. The CLI keeps its existing prepare/publish commands and exports. The website adds a fixed same-origin POST endpoint with verified sign-in, current membership checks on entry and before publishing, safe errors, a manifest size limit, and private runtime environment variables. The PostgreSQL advisory lock and atomic replacement are shared with CLI runs. No SQL migration changed.

Verified: Svelte/TypeScript reports zero errors/warnings; 123 unit tests pass; 36 PostgreSQL integration tests pass (4 optional hosted Supabase tests skipped); adapter-node and adapter-vercel production builds pass. Vercel packaging emits optional-driver tracing warnings for `pg-native` and `cloudflare:sockets`; the application uses the tested standard Node PostgreSQL driver. The generated synthesis function config contains `maxDuration: 300`. Shared-engine integration tests now also verify that a denied publication callback preserves the saved catalog. Endpoint/bridge tests cover sign-in/admin/origin denial, malformed/oversized input, shared engine/credentials/guard wiring, connection cleanup, missing configuration, same-session revocation before publication, and sanitized failures. Model calls were mocked.

The five checked-in admin browser scenarios passed across desktop/mobile and light/dark: 20 scenario runs through the same standalone harness documented above. Synthesis-specific checks include selecting a file, no request on cancellation, pending controls/progress, actionable stale-approval errors, retrying, success, and refreshing topic choices. Browser publication responses are mocked; actual snapshot/classification/transaction behavior is covered by the SQL-backed integration suite. Artifacts remain in ignored `test-results/admin-standalone/`.

No live OpenRouter calls, hosted migrations, deployments, or citizen-data changes were performed. Configure private host `DATABASE_URL` and `OPENROUTER_API_KEY`, redeploy, and use a reviewed file covering the current corpus. Request duration and platform timeouts remain deployment limits; long jobs can still use the CLI. The approval gate was retained and no raw content is auto-approved.

## Confirmation-only synthesis — 2026-11-23

The website now confirms and synthesizes directly from current published database content, without an approval-file upload. The CLI review/publish workflow remains supported. Website payloads exclude transcripts/screenshots/account data and locally filter common identifiers; suspected secrets/confidential markers abort the whole run. Pattern filtering cannot guarantee anonymity or detect arbitrary confidential text. The confirmation explicitly discloses this risk.

Verified with synthetic data and mocked model responses: 128 unit tests, 37 database integration tests (4 hosted tests skipped), and 20 standalone browser scenarios across desktop/mobile and both themes passed. Automatic-synthesis integration tests cover all 27 synthetic issues across multiple pages/batches, identifier removal, omission of immutable transcript evidence, and preservation of the catalog when one issue contains a possible secret. Existing atomic swap, overlap, stale snapshot and revoked-admin publication tests pass. Browser coverage now checks confirmation with no file input, cancellation, pending controls, 429/retry, successful topic refresh, and the updated single-chart overview. No live OpenRouter calls or citizen-data changes were made.

## Profiles and account settings — 2026-11-23

Implemented public author names/circular pictures on issue lists/details and root/reply comments; a private account-menu identity block; `/settings` with required first/last name fields and PNG/JPEG/WebP picture updates/removal; and confirmed account deletion. Existing accounts without profile names show **Name not set**. Auth account deletion removes profiles, pictures, private ownership mappings, admin membership and ballots, while retaining issues/comments/evidence under **Deleted user**. Emails remain confined to the current verified user's account menu. Names are self-entered and not identity verified.

Verified:

- All SQL migrations, including `20261124010000_profiles_and_account_deletion.sql`, installed from scratch in a new disposable PostgreSQL database.
- 40 database integration tests passed; 4 optional hosted Supabase tests remain skipped. New tests exercise self-only profile writes, denied direct private-table access, public-safe attribution, name validation, avatar format/size and Storage ownership/read/delete policies, name changes reflected in existing content, both Storage owner metadata variants, and deletion preserving issues/comments with default-picture attribution.
- 138 unit tests passed. New tests cover name validation, supported/forged/oversized image signatures, required deletion confirmation, verified-current-account targeting despite a forged ID, signout after deletion, and stopping when Storage cleanup fails. Svelte/TypeScript and Prisma validation passed.
- Eight profile browser scenarios passed across desktop/mobile and light/dark, using the existing standalone harness against the real app and SQL-backed SDK fixture. Coverage includes settings protection, saving names and a picture, menu identity/email, public issue/comment attribution, invalid-image failure preserving names, Cancel, confirmed account deletion and retained contributions/default pictures as seen by another account. Twenty existing admin/synthesis browser scenarios also passed.
- Browser Auth administration and image HTTP transport are simulated; database roles/RLS and cascades are real. No hosted user, profile or contribution was changed. The service key used in browser testing is a fixture-only value.

External setup: apply the migration before deploying, set private `SUPABASE_SERVICE_ROLE_KEY` for account deletion, and allow multipart requests with `BODY_SIZE_LIMIT=3M` on Node hosts. Historical users must enter their names in Settings; no names were fabricated or inferred from email addresses. Actual hosted Auth deletion/Storage ownership transfer still needs an isolated-project smoke check.

Profile feature production checks: adapter-node and adapter-vercel builds passed (Vercel retains the existing optional PostgreSQL-driver tracing warnings). Desktop/light and mobile/dark Settings/account-menu screenshots were visually inspected, and neither viewport had horizontal overflow.

## Unified discussion and initials — 2026-12-02

Moved the wanted/unwanted vote controls above the results bar and connected them to one shared comment panel on cards and detail pages. Removed the separate reason-list switch. Public author RPCs now return initials; private Account/Settings retain full names. Each root/reply can show the author's current wanted/unwanted ballot as a green/red thumb, with a clickable, keyboard-accessible information button. Withdrawn/missing ballots show No vote. Older comments/replies and stored stances remain intact; replies to historical roots preserve the root stance internally.

Verified with synthetic disposable data:

- Every SQL migration, including `20261202160000_unified_discussion.sql`, installed successfully on a fresh local PostgreSQL instance.
- 44 database tests passed; 4 optional hosted tests skipped. New coverage checks cross-stance pagination, totals/previews, initials without account IDs/full names, non-voter alignment masking, current vote changes/withdrawals, and idempotent replies to legacy roots. Existing ownership, Storage, account deletion, admin and topic tests passed.
- 138 unit tests passed; Svelte/TypeScript checks passed with zero errors/warnings.
- 32 standalone browser scenarios passed: discussion and profile scenarios across desktop/mobile and light/dark, with SQL-backed SDK fixtures and simulated Auth/file transport. They cover vote order, one shared composer, draft preservation when switching votes, current alignment and clickable explanation, comment/reply posting, retries, pagination, safe rendering, deletion, private full-name account menu and public initials. The installed Chrome crashed initially; the complete passing run used downloaded Playwright Chromium. Artifacts: ignored `test-results/unified-1796222117689/`.
- Visually inspected desktop/light and mobile/dark discussion cards, including connected controls, shared comments and the two alignment colors.

No hosted migration or citizen-data change was performed. Apply the new SQL migration before deploying the matching app. No new environment variables or Prisma schema changes are needed.

Unified-discussion production builds passed with adapter-node and adapter-vercel. Vercel emits the existing optional `pg-native`/`cloudflare:sockets` tracing warnings. Feature formatting checks passed. Hosted permissions/transport remain an external smoke check.

## Shared participation foundation — 2026-12-11

Implemented and reviewed the shared foundation without creating production starter examples. See `docs/review/participation-foundation.md` for final copy, screenshots, operation/setup instructions and limitations.

- `npm run format:check`, `npm run check` (0 errors/warnings), `npm test` (144 passing), `npm run prisma:validate`, `npm run build`, and `VERCEL=1 npm run build` passed. Existing optional `pg-native`/`cloudflare:sockets` tracing warnings remain in the Vercel build; adapter output completed successfully.
- Fresh local PostgreSQL installation of all migrations, plus 52 passing integration tests; 4 optional hosted Supabase tests skipped. Real role/RLS tests cover moderation, redacted public reads, private audit/starter/run records, current admin revocation, retained hidden starter entries, collection revisions/presentation validation, comment labels, no-article creation and Storage visibility.
- An isolated upgrade test applied all earlier migrations, inserted synthetic historical account/role/contribution/vote/comment/evidence rows and customized reference text, then applied the four foundation migrations. Original content, ownership, membership, ballot, historical association and custom reference were preserved; historical comment labels were added without rewriting their source stance/body.
- Full 148-scenario browser regression across four viewport/theme combinations passed. After final My Issues cache and hidden-starter safeguards, 68 relevant scenarios passed again, including four new My Issues moderation/cache tests (152 distinct combinations covered overall). Used checked-in Playwright test bodies, hooks and assertions through a standalone runner; the desktop test-worker wrapper did not reliably terminate. Public browsing, topic filtering/rank paging, profiles/account deletion, admin access and cleanup, chatbot selection/editing, comments/replies, tutorial submission/skip/replay, mobile keyboard viewport, keyboard tabs, article expansion and theme persistence passed.
- Topic grouping used synthetic content and mocked OpenRouter completions only. Whole-corpus classification/reconciliation, validation failures, preflight failures, concurrency exclusion, snapshot drift, atomic replacement and private run history were exercised. No live provider requests or production data modifications occurred.
- Review PNGs live in `docs/review/screenshots/`. Managed Auth/email, hosted Supabase API/Storage transports and actual deployed Vercel execution remain external smoke checks. The local adapter simulates transport while invoking real SQL under application roles. No new environment variables are required; existing private database/provider settings and all four `20261211*.sql` migrations are required for topic operations.

## Chatbot Send recovery — 2026-12-14

Replaced direct browser `crypto.randomUUID()` calls with a shared secure UUID helper that falls back to `getRandomValues` when `randomUUID` is unavailable (including local HTTP contexts). Chatbot message preparation is guarded with error recovery: failure preserves the draft, shows an actionable error, and releases the sending state for retry. Related issue/comment ID creation uses the same helper. No schema or authentication changes.

Verified: 146 unit tests, zero TypeScript/Svelte errors or warnings, targeted formatting, Node production build, and 24 chatbot browser scenarios across desktop/mobile and both themes. The new browser regression disables `randomUUID`, forces ID creation failure, checks draft retention/no partial exchange, and retries successfully. Synthetic local Auth/Storage transport and disposable PostgreSQL only; no production records or live provider requests were used. The user's specific deployed browser error was not directly observed.

## Comment POST dependency repair and curation diagnostics — 2026-12-14

The configured database had public `post_labeled_comment` but lacked its private `raw_post_case_comment` dependency. Added and applied the idempotent, function-only `20261214010000_repair_comment_writer.sql` migration. It restores the original guarded private writer and revokes direct execution from application roles. No participant records were changed. A nonexistent-issue probe now reaches the expected P0002 guard rather than failing on an undefined function. Public API/database collection and revision metadata matched.

Added safe write diagnostics distinguishing missing schema, stale curation revisions, authorization and known validation errors, without returning SQL details or row contents. Curation unchanged/insert checks against the configured database passed inside transactions that were rolled back; the user's collection POST 400 remains under investigation pending its response body. No collection changes were committed.

Verified 148 unit tests, 53 local PostgreSQL integration tests (4 hosted tests skipped), Svelte/TypeScript checks, and the Node production build. The new database regression removes the private helper, reproduces 42883, applies the repair, checks idempotent labeled posting and rejects direct access. Local test records are synthetic and rolled back.

## Starter collection single-result save — 2026-12-14

Investigated reported database code 21000 on `/starters?/save`. Confirmed the running localhost feed metadata matches the configured database. Direct unchanged and multi-entry curation probes passed in rolled-back transactions, so the original failure was not reproduced through direct SQL and its precise failing expression remains unconfirmed. Native browser inspection was unavailable because Computer Use permission was not granted.

Added and applied function-only migration `20261214020000_starter_save_result.sql`: an authenticated/admin-guarded `save_starter_collection` RPC returns exactly one JSON result, uses explicit aggregate variables, retains revision conflict checks, ordering, validation and private audit/history behavior, and supports the legacy RPC through a wrapper. The SvelteKit save action now calls the new endpoint. No existing collection membership/order or participant content was changed by applying this migration. A configured-database multi-entry smoke save returned one successful result inside a rolled-back transaction. Actual signed-in hosted API confirmation still requires the participant retry.

Verified: 148 unit tests, 54 disposable PostgreSQL integration tests (4 hosted tests skipped), zero Svelte/TypeScript diagnostics, production Node build, and four curation browser flows (desktop/mobile × light/dark) through the new SDK endpoint using synthetic fixtures. Added a regression for multiple entries, reverse ordering, idempotent retry and denial for ordinary accounts.

## Mobile-first layout refactor — 2026-12-15

Added `src/responsive.css` as the shared mobile-first geometry layer, imported after component styling. Phone defaults cover gutters/type/actions, header/account menu and safe-area navigation, homepage/starter/reference sections, narrow filters, compact summaries, detail/evidence/discussion, forms/settings/dialogs and chatbot controls. Wider layouts opt in from 768px and the detail sidebar from 1024px. Sort/Topic stack at 320px and share a row from 360px. Short issue descriptions no longer duplicate their headings.

The existing live topic overview is behind a keyboard-accessible Explore topics disclosure on phones, initially open on desktop. Explicit toggle handling avoids hydration/native-toggle races. A per-tab session preference retains expansion; topic paging/selection uses navigation snapshots. Chat messages/evidence remain temporary and are not written to storage by this change.

Verified: 135 browser scenarios passed through checked-in Playwright bodies/hooks/assertions via the standalone runner at 320×740 light, 390×844 dark, 430×932 light, 768×1024 dark and 1440×1000 light. Coverage includes no horizontal page overflow, filter geometry, keyboard disclosure and return-navigation expansion, chat and compact keyboard viewport, selection/form submission, comments, onboarding, admin curation/moderation/deletion, live overview updates and ranked pagination. Updated existing overview tests to explicitly expand the phone disclosure when testing chart contents.

Also passed formatting, TypeScript/Svelte (0 errors/warnings), 148 unit tests, Node production build and Vercel production build. Existing optional pg driver tracing warnings remain in the Vercel build. No schema changes, new environment settings or production-data mutations. Browser tests used disposable local SQL/Auth/file fixtures; physical iOS/Android devices and hosted deployment were not tested. Current visual notes and synthetic-data screenshots: `docs/review/mobile-first.md`.

## Issue previews and current comment votes — 2026-12-15

Issue summaries now show preferred behavior once, without duplicate descriptions, vote/comment numbers, sample badges or article numbers. View issue is centered independently of owner/admin actions. Participant-facing labels, form validation and tutorial copy use Good response / Bad response. Comment/reply label selectors were removed. Every visible comment's alignment comes from its author's current ballot; missing/withdrawn ballots show No vote. Vote changes update all displayed own roots and replies, retain expanded pages and drafts, and still update when the ballot saves but the totals refresh fails. Aggregate visibility rules remain enforced separately. A compact selection-heading adjustment also keeps the conversation reachable at 320×320.

New migration: `20261215010000_current_comment_vote.sql`. It changes the private comment serializer only, publishes current alignment to public thread readers, omits historical labels and retains hidden-comment redaction, without exposing account identifiers or rewriting data. It was applied only to disposable local test databases during this task. Apply it to the configured Supabase deployment before deploying the app; no new environment configuration is needed. Prisma retains/documented the historical label column.

Verified: 148 unit tests; 55 local PostgreSQL integration tests, with 4 real hosted Supabase tests skipped because isolated hosted credentials were not configured. SQL tests cover anonymous reads of current alignment, roots/replies following switched and withdrawn ballots, ignored historical labels, hidden redaction, aggregate masking, permissions and privacy. The website API rejects independently supplied comment labels. No production participant records were modified.

Final targeted browser runs passed **120 scenarios**: 95 discussion/admin/ranked-browsing scenarios plus 25 attachment-selection/mobile-layout scenarios. Both used the checked-in Playwright test bodies/hooks/assertions through the standalone Chromium runner at 320, 390, 430, 768 and 1440px widths, with light and dark themes. Checks include centered previews, initial public threads, current vote badges/info buttons and Escape, unchanged expanded threads, save/read failure recovery, comment retry/idempotency and escaped content, owner deletion, admin aggregate access and moderation, search/topic/sort/pagination, continuous conversation evidence and keyboard-sized viewport layout. Stale description-based assertions were updated to preferred behavior.

An exploratory broader starter-collection UI check could not pass because the starter section's markup is currently commented out in the workspace; those unrelated homepage/StarterCollection edits were preserved. This task does not claim the entire e2e suite passes. Physical phones and the hosted Supabase/Vercel deployment were not smoke-tested. Current interface/setup notes: `docs/review/issue-previews-and-votes.md`.

Final project checks passed: Prettier, Svelte/TypeScript (zero errors/warnings), Prisma schema validation and a production Node build. No new production migration was applied automatically.

## Homepage, Charter disclosure and sequential tutorial — 2026-12-15

Removed Try your own example links, centered homepage hero text/actions, and made issue-page Charter reference text initially collapsed behind a native keyboard/touch-accessible disclosure. Revised the existing tutorial to follow Home → Charter → All Issues → Chatbot/selection → submission form → the newly published issue. All Issues is now a guaranteed step 3, independent of the hidden/missing starter section. The final stage stays on the new issue and introduces evidence, judgments and comments. Existing completion/dismissal records, replay, bubble progress and safe real-action events are retained. No production records, database schema or environment settings were changed.

Verified 15 final browser scenarios (three flows across 320, 390, 430, 768 and 1440px widths, with light/dark themes): complete new-account tutorial with validation failure and successful real submission using disposable fixtures, empty-starter independence, skipping without submission, dismissal across sign-out/sign-in, replay, centered hero and absent example links, and initial Charter collapse plus keyboard expand/collapse. Also passed 148 unit tests, Svelte/TypeScript checks and production Node build. Hosted Auth/deployment and physical devices were not tested. Current tour copy/flow: `docs/review/tutorial-current-flow.md`.

## Five All Issues prototypes — 2026-12-15

Implemented `/issues`, `/issues/p2`, `/issues/p3`, `/issues/p4`, `/issues/p5` with shared server loading, summary cards, voting/comment mutation paths and canonical detail pages. Selector/filter/pagination context stays scoped to the active overview. Validated local `returnTo` plus existing SvelteKit snapshots restore prototype, query, loaded pages and scroll. Changed feed revisions rebuild the loaded window from fresh authorized pages rather than restoring potentially hidden cached content. Main navigation still opens `/issues`.

P1/P4/P5 fetch no discussion previews; P3 fetches only the current ballot with empty thread/count fields. P2 batches current-page aggregates and five root previews in SQL, intentionally permits its public audience to see aggregate counts before voting, and exposes independent five-comment pages through a wrapper over canonical bounded paging. Detail aggregate masking and voter privacy remain unchanged. P3 uses a transient composer only after a successful nonzero vote action; optional explanations use normal idempotent comments and disappear from this card after posting. P4 preferences use private account/issue-unique rows and owner-bound RPCs, without ranking effects. P5 uses `description` instead of `improvement`, with historical fallbacks and escaped/clamped output.

New migration `20261215020000_issue_prototypes.sql` adds private preferences, their Auth/issue cascades, index, RLS/revocations and narrowly scoped RPCs. Applied only to disposable databases during verification. Also validated the final complete migration from a clean feature schema inside a rolled-back transaction. Prisma matches the table/index and documents SQL-only controls. No production records were changed, and no AI calls, recommendations, origin analytics or separate datasets were added. The current application has no separate likes UI; existing detail functionality was preserved.

Verification: 151 unit tests; 59 local PostgreSQL integration tests (4 hosted Supabase checks skipped); Svelte/TypeScript zero errors/warnings; Prisma schema validation; formatting; production Node build. Database tests cover public P2 counts versus masked normal detail counts, missing/hidden issues, five-comment cursor pagination without duplicates, owner-only preference save/replace/clear/idempotency, invalid/signed-out/direct-table requests, and deletion cascades preserving accounts.

Browser coverage: **140 regression scenarios** passed across 320, 390, 430, 768 and 1440px widths with light/dark themes, using checked-in Playwright scenarios/hooks/assertions through the standalone Chromium runner. These cover all six initial prototype flows plus existing discussion, admin, ranked browsing/topic filters and tutorial behavior. After strengthening changed-revision restoration, the six prototype flows passed again at all five sizes (30 scenarios), and the additional vote-on-detail → fresh-page/scroll restoration flow passed at all five sizes (5 scenarios). Source tests wait for real navigation/save completion; this avoids treating a click dispatch as a completed action. No physical-device or hosted deployment smoke test was run.

Remaining setup: apply the migration after all preceding migrations, then deploy. No new environment configuration. Review/setup notes: `docs/review/issue-prototypes.md`.

## Wanted/unwanted labels and form-first attachments — 2026-12-15

Participant-facing labels now consistently read Wanted behavior / Unwanted behavior across all prototypes, forms, vote counts, commenter info, validation and tutorial copy. Existing stored good/bad values and participant text are unchanged. Shared issue previews omit the issue contributor identity/avatar and submission date, which remain visible on the canonical detail page. Comment author/date display is unchanged. Existing local View more details, evidence-layout and CaseList copy edits were preserved.

Chatbot's Continue to issue now opens the form immediately with the entire current conversation as read-only evidence. The new Select messages button beneath it opens the existing contiguous First exchange / Last exchange interface. Confirming returns only that selected section to the form, retaining typed description, preferred behavior and classification. Browser Back from the picker restores the original attachment, and Back to chat returns full history plus the unsent chat draft without automatically opening the picker. A fresh Continue from normal chatting selects the whole current conversation again. Context remains in memory only, cleared on leaving the flow or successful submission; published/edited evidence remains immutable.

The existing six-stage tutorial now explains full attachment on entering the form and supports the optional message-selection detour. Its progress covers 19 bubbles and existing per-account completion/replay behavior is retained. No migration, database data rewrite or new environment configuration is required for these changes.

Verified 140 final browser scenarios across 320, 390, 430, 768 and 1440px widths, with light/dark themes, using the checked-in scenario bodies/hooks/assertions through the standalone Chromium runner. Coverage includes full default attachments, optional continuous selection, form/draft/classification preservation, Back cancellation, restored full chat, exact published evidence, missing/refreshed snapshot handling, all prototype labels/metadata, shared voting/comment/privacy controls, return navigation, updated onboarding, keyboard/compact viewport behavior and layouts. Also passed 152 unit tests, Svelte/TypeScript checks, formatting and production Node build. Tests used synthetic local accounts and records; no production participant records were changed. Hosted deployment and physical devices were not tested.

## Personal comments and conversation previews — 2026-12-15

P3 now retains only the current participant's own comments and replies on its cards, including after posting and reload. Its optional input still opens after a successful current-visit vote and clears/closes after submission. Existing comments stay visible; another account's comments are never fetched by this personal view, even for admins. Personal replies appear flat without fetching another person's thread. Shared detail/P2 discussion remains unchanged.

Added `/issues/p6`, `/issues/p7`, `/issues/p8` to the common selector and validated return destinations. P6 uses the updated P3 participation with a read-only preview of the latest attached user/assistant pair. The bounded batch evidence RPC never returns earlier transcript messages to the overview. Historical screenshot-only issues have a neutral absence state. P7 adds an explicit static title; P8 adds 1–3 static tags. `src/lib/prototype-editorial.ts` has separate exports for the 57 current published issues reviewed via a read-only public request; unmapped future issues receive neutral hardcoded fallbacks. No source records, form fields, AI calls or navigation topic assignments were changed.

Migration: `20261215030000_personal_comments_and_previews.sql`, applied only to disposable local databases during this task. It adds bounded owner-only comment and evidence RPCs and wraps the original prototype discussion function, moving the former base private and revoking ordinary execute permissions. No tables/columns changed, so the Prisma model remains consistent without changes. Apply this migration after its predecessors before deployment; no new environment variables are needed. No production participant data was modified.

Verified: 153 unit tests; 61 PostgreSQL integration tests (4 isolated hosted Supabase checks skipped); Svelte/TypeScript zero errors/warnings; formatting; production Node build. New SQL checks cover own roots/replies and cursor paging without duplicates, cross-account and anonymous isolation, hidden-issue rejection, bounded last-exchange output and unchanged shared detail discussion. Unit tests verify the static catalog covers all reviewed issue IDs with 1–3 tags and neutral unknown-issue fallbacks.

Final browser run: **110 scenarios passed** through checked-in Playwright bodies/hooks/assertions via the standalone Chromium runner at 320, 390, 430, 768 and 1440px widths, with light/dark themes. Coverage includes all eight direct routes and selector behavior, own-comment submission/reload/other-account exclusion/pagination/deletion, no foreign reply expansion, transcript pair limits versus full detail evidence, prototype-specific titles/tags, no page overflow, pagination/filter/scroll return for all prototypes, shared contribution regressions, onboarding and mobile layouts. Testing used disposable fixtures; no hosted deployment or physical-device smoke test was run. Review/setup notes: `docs/review/personal-comments-and-conversations.md`.

## Prototype URL and menu reorder — 2026-12-15

Public numbering is now: 1 `/issues` tags + conversation; 2 `/issues/p2` title + conversation; 3 `/issues/p3` vote then comment; 4 `/issues/p4` conversation; 5 `/issues/p5` minimalist; 6 `/issues/p6` full participation; 7 `/issues/p7` description heading; 8 `/issues/p8` interest preferences. The shared selector uses this exact order, and main navigation still points to `/issues`, now the tag/conversation view.

`prototypeOptions` is the single public-number-to-layout mapping. Overview loading, pagination requests, card composition and discussion API requests translate through it; database layout IDs are deliberately retained, so no migration, contribution rewrite or preference reset is needed. Static title/tag export names now describe their content instead of obsolete public prototype numbers. My Issues retains its minimal cards. The shared data, detail pages, ownership, vote/comment rules, private interest records and safe return contexts are preserved.

Verified 154 unit tests, Svelte/TypeScript (zero diagnostics), formatting, production Node build and **50 browser scenarios** across 320, 390, 430, 768 and 1440px widths, with light/dark themes, through checked-in Playwright scenarios via the standalone Chromium runner. Coverage includes all eight direct routes and selector/search/sort preservation; P6 public totals and five-comment pages; P8 private preferences, keyboard/outside dismissal and authentication return; personal comments across the new P1/P2/P3/P4 routes; prototype-specific title/tag/evidence fields; full evidence on detail; loaded-page/scroll restoration and browser Back for every public prototype; and return after vote-driven feed revision changes. Tests used disposable local records. No production data was modified. No new setup is required beyond deploying the updated app; hosted deployment and physical devices were not tested.

## Card content and mobile box spacing — 2026-12-15

Public Prototypes 1, 2 and 4 no longer render the preferred-behavior text in their overview cards. Prototype 2 retains its editorial title; Prototypes 1 and 4 use their existing tags/conversation presentation. Preferred behavior remains on the full issue and other relevant prototypes.

Corrected the shared evidence/comment spacing from phone defaults upward: conversation boxes have a real inset rather than zero padding, the evidence header uses a controlled gap instead of a layout `<br>`, and comments have one padded wrapper instead of two. Removed redundant card discussion top spacing and stacked title/tag margins. Comment inputs are block-level, use 16px text to avoid phone zoom, and align with comment headings; composer/footer spacing uses one grid gap. Card insets increase from 12px on phones to 16px on wider screens. Detail/form evidence and shared detail comments use the same corrected components.

Verified all eight prototypes at 320px light, 390px dark, 768px dark and 1440px light using disposable synthetic accounts. Measured evidence bubble insets, aligned composer edges, no horizontal overflow and absence of the removed content; also checked detail comment alignment. Captured and visually inspected local phone screenshots. Twenty existing prototype/participation browser scenarios passed on desktop in light/dark modes, including shared contributions, own comment pagination/deletion, interest controls, full detail evidence, filtering and return-navigation restoration. Svelte/TypeScript checks and production Node build passed. No database migration or production data change; physical devices and hosted deployment were not tested.

## Optional issue details and inline evidence selection — 2026-12-17

Combined the description and preferred-behavior text into the optional **What happened, and what would you prefer?** field. Added optional Title (120 characters) and Tags (up to three, 30 characters each), persisted through authenticated owner-bound saves, edits, reloads and the message-selection detour. The Attached conversation section now includes **Choose messages to include** beside its included-message count. Existing required behavior selection, continuous selection, temporary chat lifecycle and immutable published evidence remain intact. Historical text prefills the combined editor without truncation; existing records are unchanged until their owner saves an edit. The tutorial and issue detail/preview/search paths support the new representation.

Apply `supabase/migrations/20261217010000_optional_issue_details.sql` after all earlier migrations before deploying; Prisma is consistent. No new environment configuration. The complete set of 22 migrations applied successfully from scratch to a disposable local PostgreSQL database. No production participant data was modified.

Final checks passed: Svelte/TypeScript zero errors/warnings; 159 unit tests; 65 PostgreSQL integration tests, including topic publication compatibility (4 hosted Supabase checks skipped); Prisma validation; formatting; production Node build. Database tests cover omitted/cleared optional fields, repeat saves, historical conversion, title/tag/combined search, bounds, owner isolation, immutable evidence and stale versions.

Browser verification passed 115 scenarios across 320, 390, 430, 768 and 1440px widths in light/dark modes, using checked-in Playwright scenario bodies/hooks/assertions through the standalone Chromium runner. Coverage includes empty optional submissions, metadata create/edit/clear/reload, safely rendered text, selection/draft preservation, failed-save preservation, updated onboarding, chatbot, prototype regressions and mobile layouts. Ten focused scenarios passed again after adding full-ID confirmation labels for text-free issues, including cancelled deletion. The final change extending the explanation limit to accommodate historical maximum-length text was verified by unit/database/project checks. Hosted deployment and physical devices were not tested. Review notes: `docs/review/optional-issue-details.md`.

## Saved prototype metadata and historical explanation merge — 2026-12-17

Prototype 1 (`/issues`) now displays only the issue row's saved tags; Prototype 2 (`/issues/p2`) displays its saved title. Removed hardcoded editorial fallbacks from the shared card component. Missing tags are omitted and missing titles show “Untitled issue.” The existing authenticated `save_issue` transaction already stores metadata on the matching `public.cases` row and the browse RPC already selects these columns; those permissions and persistence paths are reused.

New migration `20261217020000_saved_issue_metadata.sql` fills null historical explanations with exactly `description || E'\n' || improvement`. Existing source columns, timestamps, versions, metadata, evidence and participant contributions are retained. Explicit modern explanations, including empty strings, are preserved. Legacy-client writes now synchronize the same combined text. The editor and detail share an exact newline fallback for older records; detail displays the explanation once. No schema changes or new environment variables; Prisma remains consistent.

Verified: 160 unit tests, 66 local PostgreSQL integration tests (4 hosted Supabase tests skipped), Svelte/TypeScript zero diagnostics, Prisma validation, formatting and production Node build. A transactional migration test covers repeated execution, exact multiline/whitespace preservation, unchanged source fields/timestamps/versions, retained title/tags and empty modern explanations, and authenticated legacy saves. Browser checks passed 25 scenarios at 320, 390, 430, 768 and 1440px widths in light/dark modes through checked-in Playwright scenarios with the standalone Chromium runner. Coverage includes saved title/tag display on the corresponding prototypes, reload/edit/clear behavior, no fabricated metadata, evidence selection and own-comment/evidence regressions. Testing used disposable local data; production data and hosted deployment were not modified/tested.

Setup: apply the new migration after `20261217010000_optional_issue_details.sql`, then deploy. See `docs/review/optional-issue-details.md`.

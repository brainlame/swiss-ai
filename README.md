# Swiss AI

A SvelteKit/TypeScript participation app associated with Apertus. Concrete examples, judgments and explanations reveal what people want AI to do, including contextual boundaries and disagreements. The Apertus Charter is an optional reference. Contributions do not automatically amend the official Charter or train a model. The blue light/dark interface supports mobile and desktop.

## Install and run locally

Use Node 22.12+ (Node 24 LTS recommended) and npm. Dependencies and the lockfile are pinned.

```sh
npm ci
cp .env.example .env
# Apply migrations and configure email codes as described below.
npm run dev
```

Open http://localhost:5173. The supplied Supabase URL and publishable key are in `.env.example`; `.env*` files are ignored. SvelteKit’s environment APIs read the values declared in `src/env.ts`. The app uses the Supabase SDK for queries, authentication and historical Storage access. No admin key is required for ordinary requests.

## How the app works

The fixed bottom tabs are **Home**, **Chatbot**, and **All Issues**, on desktop and mobile. Account and signout are in the header; **My Issues** is an account destination.

1. Sign in or join at `/signin` with an emailed six-digit code.
2. Open Chatbot and send messages. Hints opens a keyboard-accessible dialog with one clue for each of the 50 predefined behaviors. This is a simulation; some replies are intentionally flawed.
3. Choose **Submit an issue** in Chatbot. Set the first and last exchange to select a continuous section. The latest exchange is selected initially; **Select all** includes the whole chat. Choose **Continue to issue** to attach only the highlighted messages.
4. Review the read-only message bubbles, describe the issue, choose unwanted (new-issue default) or wanted behavior, and explain what you would prefer. **Back to chat** restores the full conversation and its highlighted range; form text and selections are retained when returning to the issue form.
5. Submit to publish. Anyone can find the issue in All Issues, search both text fields, filter by topic, choose a sort order, and load more issues. Owners can edit issue fields and classification, or delete their issue.

Active chats stay in browser memory, without saved history, local/session storage, message URLs or application logs. Only one unsaved issue flow is retained while navigating between Chatbot and the form. **Back to chat** restores all messages, the selected range and any unsent chat draft. A temporary copy of the form fields also survives this round trip. No unselected messages are sent to the issue API or database. Leaving this two-page workflow, signing out, refreshing, or successfully submitting clears this return context. `/submit` without a handoff redirects into Chatbot. A query parameter alone cannot supply evidence. JavaScript is required for the simulation and its form.

Selections use inclusive first/last exchange boundaries and one contiguous array slice; an exchange is one user message plus its chatbot reply. Boundary controls adjust together to prevent inverted ranges. A single exchange, a longer section, or the entire conversation is allowed, with no gaps or orphaned replies. Evidence is frozen before navigation and remains read-only. An unchanged retry keeps its submission ID; changing the attachment resets the ID while retaining the written form fields.

Messages contain only `role` and `text` when attached; message IDs, timestamps and internal matched rules are omitted. Evidence preserves line breaks and renders as escaped text. The app validates 2–100 alternating user/assistant messages, complete pairs, 1–10,000 characters per message and at most 100,000 characters total. JSON request bodies are limited to 512,000 bytes. The server checks simulated replies against the local matcher. SQL independently validates structure/size and makes persisted transcripts immutable. This is contributed evidence, not a cryptographically certified record of chat origin; a direct authenticated API caller can supply structurally valid text.

No new screenshot inputs, image uploads or screenshot requirements remain. Historical screenshots and older prompt/reply evidence stay visible. Historical unclassified rows remain `NULL`; an owner must explicitly choose a classification when editing them. Editing retains historical images unchanged. Deletion still removes associated evidence using the Storage API before removing records; failed cleanup is visible and retryable.

## Issue terminology and compatible links

The public interface, navigation, validation messages and page titles use **issues**. Canonical pages are `/issues`, `/issues/[id]`, `/issues/[id]/edit` and `/my-issues`; the read/discussion API uses `/api/issues`. Existing `/cases` and `/my-cases` links redirect with their query strings intact, and legacy `/api/cases` endpoints remain compatible. Database table names, RPCs, Prisma model names and existing evidence are intentionally unchanged, so this rename and selection update requires **no new migration**. Apply the existing migrations for the underlying app if they have not already been installed.

## Database and Storage setup

SQL migrations are authoritative. Do not use `prisma db push` or Prisma migrations. `prisma/schema.prisma` documents public constitutions/issues/screenshots and private ownership/uploads, with comments for SQL-only checks, triggers, policies, RPCs and indexes. Prisma 7 uses `prisma.config.ts`; `npm run prisma:validate` needs no running database.

An administrator must apply unapplied migrations in filename order:

- `20261012000000_initial.sql`: schema, private owner mapping, RLS, Storage, search/browsing indexes and exactly 11 sample principles.
- `20261015000000_chat_exchange_evidence.sql`: historical prompt/reply support.
- `20261023000453_conversation_cases_and_email_codes.sql`: nullable transcript/classification columns, bounded transcript checks, immutable evidence, atomic `save_case`, retired creation/upload RPC access, and a restricted password rejection hook.
- `20261029155023_case_votes_and_comments.sql`: public comments, private comment ownership and ballots, bounded discussion reads, authenticated vote/comment mutations, and comment deletion with reply-preserving tombstones.
- `20261104213249_trending_issues_and_live_overview.sql`: transactional vote counters, indexed ten-row trending pages, public-only aggregates and an identity-free Realtime revision signal.
- `20261106052146_behavior_votes_and_reason_threads.sql`: behavior votes, separate reason threads, archived usefulness ballots, and support for labeled samples.
- `20261106163043_issue_topics.sql` adds the topic catalog, assignments and public feed filter.
- `20261110160000_issue_sorting.sql` adds time-based trending, discussion and controversy rankings and invalidation for ballots and comments.
- `20261120160000_topic_overview_optional_principle.sql` allows issues without a principle reference and adds topic counts to the live overview.

Existing installations apply **only the unapplied migration(s)**. These additive upgrades do not relabel historical issues, alter Auth identities/password hashes, or delete evidence. The conversation migration (`20261023000453`) retires `begin_case` / `commit_case` and revokes `reserve_upload` from app users: deploy the matching app immediately after the migration, because old app versions use those RPCs. Existing incomplete legacy drafts are kept private and can be removed by housekeeping rather than published through the retired flow.

Using the authenticated Supabase CLI 3 (explicit hosted target):

```sh
supabase login
supabase migration up --remote=sfccsrznnxivtmcixlwd
```

If earlier files were applied manually and are not in CLI migration history, use SQL Editor again for the new file instead of rerunning the older files. Paste each unapplied file into Supabase SQL Editor inside `BEGIN;` / `COMMIT;`. For an existing installation, apply each unapplied migration in order. For example, if all earlier migrations are already applied:

```sh
psql "$ADMIN_DATABASE_URL" -v ON_ERROR_STOP=1 -1 \
  -f supabase/migrations/20261106163043_issue_topics.sql
```

Keep `private` and `storage` out of the Data API exposed schemas. Public rows contain no owner IDs/emails; ownership is in `private.case_owners`. New creation binds `auth.uid()` without accepting an owner parameter. Restricted security-definer RPCs enforce ownership/version checks because ordinary clients have no direct table-write grants. `save_case` inserts a complete public issue and private owner atomically; UUID retries and a transaction lock prevent duplicate creation. Exact retried saves are idempotent. Older evidence is immutable. Existing screenshot bucket/policies remain intact. Review pre-existing policies when installing into a shared project.

All Issues uses literal substring search with a GIN trigram index and topic filtering. The sort dropdown defaults to **Trending**, using total wanted plus unwanted votes divided by `(age in hours + 2)^1.5`. **Widely discussed** sorts by the number of non-deleted comments, including replies across all threads. **Controversial** sorts by the smallest proportional vote margin, `abs(wanted - unwanted) / total votes`, excluding zero-vote issues. Sample vote baselines count toward these scores. All orders break ties by creation time and issue ID, newest first. Database pagination uses an offset, a fixed ranking timestamp, and a revision guard. Ballot, comment, issue, and topic changes require a refresh before appending another page. Each SQL query returns ten rows plus one look-ahead, and the app displays ten before **Load more** appends the next ten. My Issues retains its existing date sorting and 12-row pages. Pagination is in SQL, query state is in the URL, and appended results are deduplicated. Browse responses omit full transcripts; cards include descriptions and proposed improvements, and detail pages retrieve the evidence separately so long conversations do not inflate every feed page.

For local Supabase with Docker:

```sh
supabase start
supabase db reset
supabase status
```

Set the local URL and publishable key from `supabase status` in the ignored `.env`. Local Auth settings and email templates are checked in. Restart the stack after changing `supabase/config.toml`.

## Email-code authentication: required hosted setup

The single sign-in/signup UI uses `signInWithOtp({ email, options: { shouldCreateUser: true } })`, followed by `verifyOtp({ email, token, type: 'email' })`. A new address is registered by Supabase during the request, but cannot authenticate or own issues until verification succeeds. Existing users authenticate into their existing ID and retain ownership; no account recreation or data migration occurs.

The existing SSR client writes session cookies and refreshes them; `hooks.server.ts` verifies `auth.getUser()` before protected operations. The app validates return paths, supports string codes with leading zeros, pasting, numeric keyboards and one-time-code autofill. Incorrect/expired codes, sending failures and rate limits have actionable messages. A short-lived HttpOnly challenge cookie remembers the email/step and a 60-second resend cooldown; it contains no verification code. Supabase independently enforces its actual send/verification limits. Signout uses Supabase Auth.

**Do these in the hosted Supabase project before deploying:**

1. Authentication → Sign In / Providers → Email: keep Email and new-user signup enabled; keep email confirmation enabled. Set **OTP length to 6**, **OTP expiry to 600 seconds**, and minimum email resend interval to **60 seconds**. The current CLI equivalents are checked in as `otp_length`, `otp_expiry`, and `max_frequency`. Dashboard labels may vary.
2. Authentication → Email Templates: replace **Magic Link** and **Confirm signup** bodies with `supabase/templates/email-code.html`, and use the corresponding code subject. It uses `{{ .Token }}`, with no confirmation/magic link. Both templates matter: first-time and existing users can follow different mail paths.
3. Configure custom SMTP for actual citizen delivery, set a verified sender, and review Auth rate limits for your expected traffic. Supabase’s default mail service is limited and is not a production mailing setup. Test delivery to both a new email and an existing account, including spam folders.
4. Authentication → URL Configuration: set Site URL to your production origin. The code flow verifies on `/signin` and needs no email-link callback. Retain allow-listed `/auth/callback` and `/auth/confirm` URLs only if you still support already-issued confirmation links or the legacy Google OAuth endpoint. `/signup`, `/forgot-password`, and `/reset-password` now redirect to the one code flow and accept no password actions.
5. **Password login control:** the new migration provides `public.reject_password_login(jsonb)`. On a supported **Teams or Enterprise** plan, Authentication → Hooks → Password Verification Attempt: select that Postgres function and enable it. It rejects password attempts with `should_logout_user=false`, preserving existing code sessions. Local config enables this hook. Verify a known existing password is rejected via the direct Auth API while OTP still works.

**Platform limitation:** removing password UI does not disable Supabase’s password endpoints. The current hosted Password Verification Attempt hook is limited to Teams/Enterprise. On Free/Pro, existing passwords can still authenticate through the direct Auth API; there is no separate email-password provider toggle that safely leaves email OTP enabled. Direct signup/recovery/password-setting APIs are also controlled by Supabase rather than SvelteKit. The verification hook blocks password sign-in where available, but does not remove stored credentials or disable every password-management endpoint. Do not disable Email entirely (that also breaks OTP), delete users, or manually rewrite `auth.users` password hashes. A fully enforced code-only policy requires the supported hook/plan or a separately configured compatible Auth deployment. The app makes no claim that old passwords are unusable until this control is activated and tested.

Google buttons have been removed to present the requested single email-code experience. Existing Google identities and the older OAuth callback/start endpoints remain intact for compatibility; no Google credentials are required for the new flow.

Reference: [Supabase email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless), [Auth hook availability](https://supabase.com/docs/guides/auth/auth-hooks), [Password verification hook](https://supabase.com/docs/guides/auth/auth-hooks/password-verification-hook), [CLI email configuration](https://supabase.com/docs/guides/local-development/cli/config).

### Receiving a link instead of a code

Running `npm run dev` starts the website locally; it does not start or configure Supabase. The supplied `.env.example` points at the hosted project `sfccsrznnxivtmcixlwd`, so its dashboard templates control the emails even on localhost. The templates in `supabase/config.toml` apply only to a local Supabase stack.

In [the hosted project's Auth email templates](https://supabase.com/dashboard/project/sfccsrznnxivtmcixlwd/auth/templates), save `supabase/templates/email-code.html` as the body for **both Confirm signup and Magic Link**. It must display `{{ .Token }}` instead of a `{{ .ConfirmationURL }}` link. `signInWithOtp` supports both formats and does not override the email template. Also configure the hosted Email provider's OTP length to 6 and expiry to 600 seconds to match the form.

After saving, request a **new** code from the app and check the newest email. Already-delivered emails do not change; changing hosted templates does not require rebuilding the website. These settings affect every app using that Supabase project. For a truly local backend, start the local Supabase stack, use its URL/key in `.env`, and restart the app; restart that stack after template/config changes.

## Voting and discussions

All Issues uses wider reading cards with an issue description, proposed improvement, voting bar, comments and an **Open issue** link. Issue detail pages share the same discussion component and data. Choose **Wanted behavior** or **Unwanted behavior** to vote on the chatbot response. A vote opens its matching reason thread. Readers can switch threads independently, and replies stay on the side where the thread began. The constitution is the collection of all 11 numbered principles.

Anyone can read vote totals, the two newest top-level comment previews and expanded threads. Signing in is required to vote, comment or reply. An account has one ballot per issue; choosing the other vote switches it, and selecting the current vote removes it. Vote buttons retain the reference design’s green/red selected states and use explicit text/pressed states. Empty vote totals have an unfilled bar.

Issues and comments show the author’s initials and picture. Profiles and account identifiers remain in a private table; public author responses contain names and picture paths only. `public.case_comments` contains message IDs and thread references, never Auth identifiers or emails. Ballots live in `private.case_votes`; ownership lives in `private.comment_owners`. Public read RPCs return aggregates and a current-request `my_vote` / `can_delete` boolean, never account UUIDs or emails. Existing no-store response headers prevent personalized state from being shared by caches.

Comments are escaped plain text, 1–2,000 characters, with relative timestamps. Top-level comments load newest first; **Show all comments** expands them and fetches 10 per page. Replies load chronologically in pages of 10. Every comment has Reply; replies to replies join that top-level thread, like a YouTube discussion. Cursor ordering includes the unique message ID to prevent ties from skipping rows. Authors can delete their own comments after confirmation; a deleted parent becomes a tombstone while its replies remain. Deleting an issue cascades its comments, private ownership and votes.

Authenticated SDK calls invoke restricted transactional RPCs; ordinary users cannot write the public table directly or read/forge ballots and ownership. Blank/oversized comments, cross-issue parents, deeper nesting through direct RPCs, hidden issues, and another author’s deletion are rejected by SQL. Client-generated comment IDs make network retries idempotent. Failed requests retain typed text. Feed summaries fetch counts and at most two previews for up to 12 issues in one batch. A discussion outage leaves the issue readable and offers Retry discussion.

Apply `20261106052146_behavior_votes_and_reason_threads.sql` before deploying this version. Existing installations must also apply earlier migrations if they have not already done so. No new environment variables or third-party service is needed. Earlier usefulness ballots are archived privately. Earlier comments are available under **Earlier discussion**, and behavior totals start with the new ballots.

## Historical Storage housekeeping

Owner deletion still hides an issue, removes its images using the Supabase SDK, then deletes issue/screenshot/ownership/upload rows. Cleanup failures can be retried from My Issues. Existing abandoned files and failed deletions can use the preserved `/api/cleanup` endpoint:

- Set server-only `SUPABASE_SERVICE_ROLE_KEY` and random `CLEANUP_SECRET` (at least 32 random bytes).
- Schedule an hourly POST to `/api/cleanup` with `Authorization: Bearer YOUR_CLEANUP_SECRET`; alert/retry on non-2xx. Use a hosting scheduler or Supabase Cron with pg_net/Vault.
- The route processes up to 40 issues per run. No service credential is sent to browsers. New conversation-only issues create no abandoned image files.

```sh
curl --fail --request POST --header "Authorization: Bearer $CLEANUP_SECRET" https://YOUR_APP/api/cleanup
```

## Optional sample issues

The seed includes 50 fictional issue reports across all 11 principles. Each has an example conversation, an observation, a proposed change, and sample wanted and unwanted vote counts. The app labels the records as sample issues and discloses the sample tallies. Real ballots cast on a sample add to its displayed totals.

After applying the behavior-votes migration, load the seed into a development or demo database with administrative access.

```sh
psql "$ADMIN_DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f supabase/examples/sample_issues.sql
```

You can also run the seed in that project's SQL Editor. Stable issue IDs make repeat imports safe and preserve subsequent votes and comments.

## Trending and live graphics

Above the public feed, a leaderboard shows topics by issue count and a ring chart shows the behavior labels supplied by issue authors. Counts include **all published issues**, independent of search/filter settings and loaded pages; drafts and pending deletions are excluded. Leaderboard rows reveal topic details, and the Topic selector filters issues. Empty and update-failure states retain clear labels rather than invented data.

`issue_overview()` computes bounded aggregate output in Postgres, and `browse_trending_issues()` returns a safe projection with ten results plus one look-ahead. Neither returns owner IDs, emails or individual ballots. Private ballot triggers maintain `cases.upvotes` transactionally, including vote switches/removal and account-deletion cascades. Counter writes leave issue edit versions and update dates unchanged. SQL denies direct counter and revision writes to app roles.

The browser subscribes only to `public.issue_feed_state`, a singleton containing a global revision and update time. The migration adds **only this table** to the existing `supabase_realtime` publication. Private ballots, ownership and conversation content are never replicated by this feature. Confirm that **Database → Publications → supabase_realtime → issue_feed_state** is enabled after installation. The local-only test harness has no hosted Realtime server; browser tests simulate its WebSocket protocol while all aggregate reads and fixture mutations use real PostgreSQL.

Charts refresh on that signal, when the tab regains focus/visibility or connectivity, and every ten seconds as a recovery fallback. Hidden tabs skip refreshes. Requests are debounced, bounded by a timeout and cancelled on navigation. A failed update keeps the last counts and offers Retry. No new environment variables are needed.

Ranking pages carry a complete `(upvotes, time, cursor, revision)` cursor, returned as `nextCursor` by `/api/issues`. Clients should send those four fields unchanged alongside search/filter settings. If a vote or published issue changes between pages, SQL returns HTTP 409 through the app API. The feed preserves current cards and typed comments, offers **Refresh issues**, and starts a fresh ten-item ranking on request; it does not silently skip or duplicate entries. Changing only unwanted votes leaves the ranking valid. Legacy `/api/cases` routes remain aliases, but paginating clients must use the new cursor.

## Topic synthesis

Apply the topic migration before deploying the new feed. The job uses the project’s existing `DATABASE_URL` on a trusted development or operations machine. Set it to an administrative PostgreSQL connection for the Supabase database where you want the topics published. The sample `DATABASE_URL` targets local development. Use a direct connection or a session pooler so the job can hold its advisory lock on one connection. Install the repository dependencies with `npm ci`. Set `OPENROUTER_API_KEY` in that machine's environment or ignored `.env` file for publishing. The web app never calls OpenRouter and needs neither job credential.

Prepare a review file for all published issues.

```sh
npm run topics -- prepare reviewed.topic-approval.json
```

This creates a private review file populated from the current database, including the description, proposed improvement, principle text, behavior label and conversation evidence where present. Treat the file as sensitive. Review the prefilled text and edit or redact any fields that need sanitizing. You can clear optional evidence if it contains sensitive details. Preserve each `issueId` and `fingerprint`, then set `approved` to `true` for each safe entry. The behavior label used at publication comes from the database.

Exclude names, contact information, identifying context, account or record identifiers, credentials, private links and confidential details from every text field. The command checks for common sensitive patterns, while the human reviewer decides whether a summary is safe to share and still represents the issue. Leave an issue unapproved if it cannot be summarized safely. The entire run then stops before making any model calls. Keep the approval file out of source control. [NVIDIA free endpoint data terms](https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b:free)

Check the account's current daily free-model allowance without making a generation request.

```sh
npm run topics -- quota
```

The command reports safe usage counts and exits nonzero with the next UTC reset time when the allowance is exhausted. Publishing checks this allowance before starting synthesis. Daily exhaustion requires waiting for the quota reset. Temporary HTTP 429 responses use bounded backoff of at least 15 and 30 seconds, honor Retry-After and rate-limit reset headers, and wait up to two minutes per retry. Longer retry hints are reported for a later run. A rejected batch is retried in place, and previous published topics stay available.

Publish explicitly after review.

```sh
npm run topics -- publish reviewed.topic-approval.json
```

The command checks all approvals against one complete database snapshot. It calls the specified free Nemotron model with temporary references. The model invents its catalog from the approved evidence on every run, using broad everyday topic names of one to three words, such as Privacy, Safety or Using context. These examples do not define a fixed catalog. Both classification and reconciliation use this instruction, and validation rejects longer labels. Extra spaces are normalized and invalid classifications are retried up to three total attempts with safe corrective feedback. Failure messages identify the violated rule without printing the rejected names or issue content. Requests contain at most eight entries and 32 KB of approved content. Larger corpora use batches and a reconciliation pass across provisional groups from that same run. Each request has a 180-second deadline covering both headers and the response body. Connection interruptions and deadline expirations are reported separately. Free endpoint failures, invalid responses and stale reviews exit nonzero. If issues or referenced principle text change during the job, prepare and review an updated file. Existing published topics stay visible throughout the job. One transaction replaces the entire catalog and advances the feed revision after the final snapshot check. A successful command prints the number of topics and issues plus the published revision.

All Issues starts at **All topics**. **Unclassified** includes published issues without an assignment, including issues added after synthesis. Topic selection combines with search, sort order and ranked pagination.

The topic integration test requires a fresh disposable database with the migrations applied. Set `TEST_TOPIC_DATABASE_URL` to that database and run `npm run test:integration`. It uses synthetic rows and a mocked provider.

## Verification

```sh
npm run format:check
npm run check
npm run prisma:validate
npm test
npm run build
```

Permission tests use a **disposable database only**. The bootstrap imitates Supabase-owned Auth/Storage schemas and must never be applied to an existing or hosted Supabase database.

```sh
initdb -D /tmp/ai-constitutions-test -A trust --locale=C -E UTF8
pg_ctl -D /tmp/ai-constitutions-test -l /tmp/ai-constitutions-test.log -o '-p 55439 -h 127.0.0.1' start
export TEST_DATABASE_URL="postgresql://$USER@127.0.0.1:55439/postgres"
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f tests/postgres-bootstrap.sql
for migration_file in supabase/migrations/*.sql; do
  psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f "$migration_file"
done
npm run test:integration
npx playwright install chromium
npm run test:e2e
```

The PostgreSQL suite exercises real constraints, grants, ownership and Storage RLS using anon, owner and other users, with rolled-back fixture data. The browser suite starts the app and a loopback-only Supabase SDK transport fixture backed by real PostgreSQL. Email delivery/code issuance and file HTTP transport are simulated; fixture code `012345` intentionally tests leading zeros. Tests cover existing/new accounts, code errors, cooldown, change email, protected access/signout, keyboard tabs, light/dark desktop/mobile layouts, transcript capture/read-only display, screenshot-free saves, classifications, historical evidence, browsing and owner management. Artifacts go to ignored `test-results/`.

For actual Supabase Auth/PostgREST/Storage tests, apply all migrations and configure the password hook in an **isolated** local stack or dedicated test project. Set `TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY`, and `TEST_SUPABASE_SERVICE_ROLE_KEY`; a remote project also requires `TEST_ISOLATED_PROJECT=1`. The optional suite uses administrator-generated email OTPs for temporary fixture accounts, avoiding real email delivery, and cleans up its records. It is skipped without those credentials. Actual SMTP delivery and physical mobile keyboards still need deployment checks.

Stop the disposable database with `pg_ctl -D /tmp/ai-constitutions-test stop`. See `VERIFICATION.md` for results from this implementation.

## Deploy

Apply the new migration, configure hosted Auth, and deploy the matching app together. No new public environment variables are needed.

**Vercel:** use Framework Preset SvelteKit, this package’s folder as Root Directory, Build Command `npm run build`, Node 24.x, and turn Output Directory Override **off**. `vercel.json` clears a stale `public` override; adapter-vercel generates `.vercel/output/` when `VERCEL=1`. Add the two `PUBLIC_SUPABASE_*` values to each deployed environment (Production/Preview), then redeploy. A gitignored local `.env` is not uploaded by Git. Leave `APP_ORIGIN` unset for per-deployment origins or set the canonical origin at build time. `VERCEL=1 npm run build` verifies packaging locally without deploying.

**Node host:** `npm ci && npm run build && npm start` serves adapter-node output in `dist/`. Set the public Supabase values at runtime, optional cleanup secrets, a suitable `PORT`, and `APP_ORIGIN=https://YOUR_APP` at build time behind a proxy. `npm start` loads a local `.env` if present; hosting variables take precedence. Use HTTPS and allow request bodies of at least 512,000 bytes (`BODY_SIZE_LIMIT=3M` is in the example, allowing 2 MB profile pictures). A static-only host cannot serve SSR/Auth/API routes.

## Issue sorting and voting visibility

Apply `supabase/migrations/20261110160000_issue_sorting.sql` to the target Supabase project before deploying this update. It adds a restricted, bounded `browse_ranked_issues` RPC and ranking invalidation triggers. No tables, Prisma models, or environment variables change.

Issue lists show the preferred behavior once, without vote/comment counts, sample badges, or article numbers. Open **View issue** for evidence, voting and the shared chronological comment thread. On the issue page, others' comments sit behind a short "vote to see how others judged this issue" panel until the reader votes or chooses **Show the discussion**; owners and admins see them immediately, and signed-out visitors can still open them. Vote breakdowns remain hidden until the viewer votes, except for current admins. Individual voter lists remain private. Undoing a vote hides the breakdown again. Comment thumbs show each author’s current Wanted behavior / Unwanted behavior ballot; authors without a ballot show No vote. Comment alignment is not independently editable.

Sort selection is saved in the URL alongside search and topic filters. Applying changed filters starts at page one. Refreshing uses a new ranking timestamp, allowing trending order to change as issues age. Issue synthesis remains explicitly triggered and is independent of sorting.

## Topic leaderboard and automatic filters

Apply `supabase/migrations/20261120160000_topic_overview_optional_principle.sql` before deploying this update. New issues have a nullable principle reference. Existing references are retained when editing. The form asks for behavior, description, and proposed change. The tutorial follows those inputs.

“Where ideas gather” counts all published issues by their saved primary topics, including Unclassified for issues awaiting synthesis. Topics are ranked by issue count descending, with alphabetical tie breaking. The leaderboard displays five topics per page, with up and down arrow controls. Selecting a row reveals its topic name and issue count below the list. Topic synthesis updates the catalog and triggers the existing overview refresh.

Search applies after a 300 ms typing pause. Topic and sort selections apply immediately, reset pagination, and preserve their state in the URL. The existing navigation loading bar indicates refreshes. Legacy principle URL filters remain supported for saved links, and the database still validates non-null principle references.

## Admin access and moderation

Apply `supabase/migrations/20261122160000_admin_moderation.sql` before deploying this version. The migration creates an empty, private admin membership table. Ordinary signup and email sign-in create no admin membership. Use an existing user's UUID from Supabase **Authentication → Users** to designate the first admin.

Run these commands from a trusted backend machine with the existing server-only `DATABASE_URL` configured for an administrative connection to the target Supabase project. Apply the migration once using Supabase SQL Editor, or run:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f supabase/migrations/20261122160000_admin_moderation.sql
```

Then manage the selected existing accounts:

```sh
npm run admins -- list
npm run admins -- grant --user-id USER_UUID
npm run admins -- revoke --user-id USER_UUID
```

Email lookup is also supported.

```sh
npm run admins -- grant --email person@example.com
npm run admins -- revoke --email person@example.com
```

Missing accounts and ambiguous email matches are rejected. A repeated grant preserves the original membership and grant time. Repeated revocation is a no-op. Listing admins displays their user IDs, emails and grant times only in the trusted backend terminal. Keep `DATABASE_URL` in the ignored environment file or backend secret store. The web app uses the existing Supabase SDK client and signed-in user's cookies.

Admins see the existing wanted/unwanted aggregate vote breakdowns on All Issues and issue detail pages before voting. The ballot buttons still represent only the viewer's actual ballot. Normal readers see those breakdowns after voting. Current membership is read from the database on each privileged request, so revoking it takes effect without signing the user out. An already-rendered page may retain its controls until refreshed, while subsequent requests enforce the revocation.

All Issues shows **Regenerate topics** above the filters only for admins. It runs the protected topic-generation workflow described below. **Synthesize cases** is a separate disabled Coming soon control. Each admin issue card and detail page has a **Delete issue** control with a confirmation showing the description excerpt. Cancellation performs no deletion. Successful deletion removes the issue, transcript, ballots, comments and ownership mappings, uploads, screenshots and topic assignment. Shared topics, principles and accounts are retained. The list restarts pagination against the updated ranking and refreshes the overview.

Deletion reuses the existing staged Storage cleanup. The first guarded RPC hides the issue, the user's SDK client deletes images under Storage policies, and a second guarded RPC checks authorization and image cleanup before transactionally removing the issue and dependent rows. An image-cleanup failure leaves a hidden issue available to admins at its detail URL for retry. The original owner retains their existing deletion and edit permissions. If admin access is revoked during cleanup, a currently authorized admin or the owner can finish the retry.

Counter columns on `public.cases` are no longer directly selectable by application roles. Use explicit safe column projections for issue content and `case_discussions` for guarded vote aggregates. The current `browse_ranked_issues` feed supports all public pagination. The old `browse_trending_issues` vote-threshold cursor is admin-only to prevent threshold probes of hidden counts. Its initial page and the date-based `browse_cases` RPC return masked counts to readers who have not voted. The existing `/api/cases` aliases use the current feed. No unrestricted privileged client or membership-management endpoint is added to the website.

## Regenerate navigation topics from All Issues

On All Issues, an admin clicks **Regenerate topics**, then confirms **Regenerate topics** or chooses **Cancel**. No approval file is required. Cancelling makes no synthesis request. Publication refreshes the topic choices, overview, and issue list, preserving active filters and resetting pagination.

Configure private server `DATABASE_URL` and `OPENROUTER_API_KEY` on the app host (including the relevant Vercel Production/Preview environment), then redeploy. `DATABASE_URL` must use an administrative PostgreSQL/session-pooler connection to the same project as `PUBLIC_SUPABASE_URL`; a transaction pooler cannot guarantee the session advisory lock. A gitignored local `.env` is not deployed by Git. Apply the foundation migrations described below as well as all earlier migrations.

The website reads every currently published issue from the database, including descriptions, proposed improvements, referenced article text and behavior labels. Hidden issues are excluded. Transcripts, chat prompts/responses, screenshots, account data, filenames, comments and votes are excluded from the model payload. Database IDs and fingerprints stay server-side; the model uses temporary references. Common emails, links, UUIDs, phone-like numbers, IP/street addresses, explicit self-identifications and handles are filtered locally. Suspected credential assignments or explicitly marked confidential content stop the entire run before classification. No issue is silently omitted and content is not silently truncated; text exceeding the supported input budget aborts publication. Ordinary names or confidential information written in unexpected ways can still pass through: automatic filtering is **not** an anonymity guarantee. Confirming sends these filtered published text fields to OpenRouter and its model provider. Consider their privacy/retention policies before using this with sensitive research data. The previous CLI prepare/review/publish commands remain available as an optional manually sanitized workflow.

The same shared engine checks quota, uses the same free NVIDIA model and prompt, batches/reconciles the full corpus, validates every assignment, and atomically replaces the topic catalog. The website and CLI share the advisory lock. Current admin access is checked on entry and again before publication. Failed/overlapping runs, unsafe input, invalid model output, or corpus changes preserve the previous published topics. No model calls occur during page loads, searches or submissions. Free-model runs may require several requests for batches, reconciliation and bounded retries; a single button click is not necessarily one API request. Quota checking does not override provider rate limits; HTTP 429 is reported without paid fallback.

Keep the page open while generation runs. The request is awaited and run status is persisted. Refreshing shows the latest status; interrupted workers are detected when their advisory lock is free. The hosted model-work budget is 240 seconds inside a 300-second Vercel request. Longer jobs can use `npm run topics -- regenerate` on a trusted long-lived backend. A terminated run cannot publish a partial catalog. See the foundation section below for run-history and deployment details.

## Profiles, settings and account deletion

Apply `supabase/migrations/20261124010000_profiles_and_account_deletion.sql` **before deploying** this version. It creates private profile/avatar-upload tables, a private `avatars` Storage bucket and policies, self-only profile RPCs and public issue/comment attribution RPCs. Prisma models match the SQL. Profiles do not expose account UUIDs or emails. Initials and avatars are intentionally public and can link a person's contributions. Full names remain in private profiles and are shown to their owner in Account/Settings; public author RPCs return initials. Names are self-entered, not identity-verified. Historical accounts have no saved names and display **Name not set** until updated in Settings. Orphaned contributions show **Deleted user**. No names are inferred from email addresses and no historical identities are invented.

Signed-in users open **Account → Settings** at `/settings`. Both first and last names are required when saving, with 1–80 characters each; international names are supported. Pictures accept PNG/JPEG/WebP up to 2 MB. MIME type, size and image signature are checked on the server. Storage enforces bucket formats/size and ownership for direct requests. Filenames are random UUIDs, without account IDs or original filenames. Pictures are signed for public display only while referenced by a profile (and private pending uploads can be read by their owner). Replace/remove pictures via Settings; old uploads are cleaned up after successful saves, with explicit cleanup warnings on failure. Signature checks are not full image decoding; uploaded files should already be safe to share publicly.

Set `SUPABASE_SERVICE_ROLE_KEY` in the **private server** environment to enable account deletion. No browser receives it. The account-deletion action accepts only the current verified user's identity and requires typing **DELETE** after a permanent-deletion warning, with a Cancel control. It removes profile pictures through the Storage SDK, releases this app's issue-screenshot ownership metadata, then calls Supabase Auth `admin.deleteUser`. Auth deletion cascades private profiles, attribution mappings, admin membership and ballots; issue/comment rows and issue evidence remain. Their author now reads **Deleted user**, with the default person icon. Text and screenshot contents themselves are retained, so names embedded inside those contributions are not automatically redacted. Existing cached pages refresh on the next load. Failed cleanup/deletion reports an error and permits retry; a partially failed deletion may already have removed the profile picture. A newly registered account with the same email does not regain the deleted account's ownership.

Set Node hosting `BODY_SIZE_LIMIT=3M` (or another limit above a 2 MB image plus multipart overhead), including in an existing local `.env` if it still says `512K`. Keep HTTPS/origin checks and the application’s existing 512,000-byte issue JSON limits. Vercel must also receive the service key, followed by a redeploy. The supplied publishable key cannot perform Auth administration. Hosted account deletion and managed Storage metadata ownership should receive an isolated-project smoke check after applying the migration; local test Auth/file transport is simulated.

## Unified discussion and initials

Apply `supabase/migrations/20261202160000_unified_discussion.sql` before deploying the matching app. It changes functions only, so no Prisma model changes or new environment variables are required. Existing comments, replies, votes and stored legacy stances are preserved. Public author responses now contain **initials** instead of full names; Account and Settings still show the signed-in user's full name. The existing missing-name/deleted-account labels remain meaningful fallbacks.

**Wanted behavior / Unwanted behavior** vote controls sit above the results bar and form the top edge of one shared comment panel on detail pages. Compact cards link to the full discussion. They cast votes; they no longer switch between separate comment lists. The shared preview shows two roots; Show all comments and Load more comments page across every former stance with stable timestamp/ID ordering. Replies to historical wanted/unwanted roots automatically retain their parent's stored stance to satisfy the existing foreign key, while appearing in the same combined interface. No historical rows are rewritten or deleted.

Each comment and reply includes its author's **current Wanted behavior / Unwanted behavior** vote as a green/red thumb, plus a keyboard-accessible information button explaining the vote. A withdrawn/missing vote is labeled No vote. Alignment is visible to everyone who can read the thread, even before they vote; aggregate vote breakdowns still require a ballot for non-admins. No voter list, account UUID or email is exposed. Changes immediately update all of the author's displayed comments and replies in their current thread, and subsequent discussion reads return the current ballot for every author. Expanded threads and pagination remain open when voting. Historical comment labels remain stored but are not returned or displayed, and the website API rejects attempts to set a label.

Apply `supabase/migrations/20261215010000_current_comment_vote.sql` before deploying these comment changes (`supabase db push`, or run the file in the Supabase SQL editor). It replaces only the private comment serializer; no participant records are rewritten, and there are no new environment variables. SQL functions and masking rules are authoritative; Prisma retains the legacy label column with a compatibility note.

## Shared participation foundation (December 2026)

Current setup and interaction changes are documented in [the foundation review](docs/review/participation-foundation.md). Apply **all four** pending `20261211*.sql` migrations in order before deploying this app. They add stored Charter titles/previews, reversible moderation and comment labels, curated starters with revision/presentation records, and topic-run history. SQL is authoritative; `prisma/schema.prisma` matches the tables. RLS, security-definer RPCs, redaction, reply compatibility, audit triggers, deferrable ordering, Auth foreign keys, and snapshot/atomic publication logic are implemented in SQL and cannot be expressed fully in Prisma.

The homepage now reads the stored Apertus Charter, including its actual article count. The reference migration imports the full Charter text previously displayed from `src/lib/charter.ts` **only over the original unchanged sample seed text**. Customized text is preserved. Historic issue/article links remain unchanged. Issues can already be saved without an article; no article is inferred or required. The original contribution and immutable chat evidence stay separate from editorial starter summaries, topic assignments and internal moderation records.

### Curate examples and moderate

Use the existing developer-only admin commands with a trusted, server-only `DATABASE_URL`:

```sh
npm run admins -- list
npm run admins -- grant --user-id EXISTING_USER_UUID
npm run admins -- revoke --user-id EXISTING_USER_UUID
# The same grant/revoke commands accept --email instead of --user-id.
```

In the normal website, admins open **Curate examples** on Home or All Issues (`/starters`). Paste an existing published issue URL/ID, optionally write a 400-character editorial summary, use Move up/Move down, then Save collection. Removing an entry only removes its starter designation. Concurrent edits require a reload; no production examples are inserted automatically. Hidden entries remain visible in the editor with a status label; they are omitted publicly and reappear on restore. New entries must be published. A collection can be cleared deliberately.

Each membership/order/summary change is recorded in private revision history. For signed-in participants, the browser records only the IDs of starter cards that entered the viewport, their collection revision and first presentation time. One record per account/revision accumulates those IDs in collection order. The RPC validates membership; no transcripts, dwell-time, device IDs, external analytics or unrelated browsing activity are collected. Account deletion removes these account-associated records. A failed presentation write offers retry without blocking exploration.

Admins use **Hide issue** on summaries/detail, or **Hide comment** beside a comment. Hiding requires a short internal reason; Cancel changes nothing. **Moderation** on All Issues (`/moderation`) finds hidden/visible issues and comments, shows internal reasons/history, and offers Restore. Hidden issue source content is accessible only to current admins. Participants see an unavailable page; hidden comments become a neutral placeholder. Public comments are read through redacting RPCs rather than the raw table. Issues, transcripts, judgments and comment text remain stored. **Delete issue** remains a separate, permanent, confirmed operation with Storage cleanup. Admin grants/revocations and privileged issue deletions also create private audit events. No website admin-management interface exists.

New app screenshot URLs recheck database/Storage visibility on every image request and use `no-store`, rather than exposing reusable signed evidence URLs. Previously issued Storage signed URLs can remain valid until their original expiry, and previously downloaded content cannot be recalled. Do not treat moderation as erasing past public copies.

### Regenerate navigation topics

**Regenerate topics** is the only operational topic-generation button. **Synthesize cases** is a separate disabled Coming soon control. There are no automatic model calls on browsing, filtering, voting, comments or submission. Configure the existing private `DATABASE_URL` (direct/session pooler, not transaction pooler) and `OPENROUTER_API_KEY`. The model and broad-topic algorithm are unchanged.

The hosted request is awaited, with a 240-second model-work budget and Vercel `maxDuration: 300`. It records Running/Succeeded/Failed, completion time, issue count and sanitized failure information. The admin control polls this history; polling does not call the model. No background worker or queue was available, so none is assumed. A killed request is marked interrupted when status is next checked and the database job lock is free. The CLI and website share the session advisory lock. Source content is read in a repeatable-read snapshot; only visible published issues are included. A final snapshot recheck rejects changed corpora. Catalog replacement, assignments and success history commit atomically. Failure leaves the previous successful grouping intact. New issues stay visible as Unclassified until the next successful run.

For longer jobs, explicitly run on a trusted, long-lived backend:

```sh
npm run topics -- regenerate
```

This uses the same automatically filtered current-database input as the website; it requires no approval file. The optional reviewed `prepare`/`publish` workflow remains available. Automatic filtering is not a guarantee that prose contains no sensitive information: transcripts and screenshots are excluded, common identifiers are filtered, and suspected secrets/confidential markers abort the complete run. Review the provider's data policies before sending sensitive research content. Run history records covered issue IDs/fingerprints privately, never raw model outputs or transcripts. Completion counts and times are visible only to admins through the status RPC. No external configuration beyond migrations and the existing server variables is added.

## Mobile-first layout

The layout loads `src/app.css` for base styles, `src/responsive.css` for phone and desktop geometry, then `src/interface.css` for the shared visual design and screen-specific refinements. Filters sit side by side from 360px, wider layouts begin at 768px and the issue detail sidebar appears at 1024px. The homepage illustration in `AlpineScene.svelte` uses inline SVG and follows the selected theme.

On phones, **Explore topics** is initially collapsed so browsing controls and issues appear sooner. It remains keyboard-accessible, updates live, and preserves expansion/topic position when returning from an issue. Desktop views initially expand it. Select a row in the chart and choose **Show issues** to apply that topic while keeping the current search, sort and prototype. Header/account controls and bottom navigation remain separate. The chat viewport continues to respond to the visual viewport and mobile keyboard. Controls use readable text sizes, comfortable touch targets and safe-area spacing. No database migration or new configuration is needed for this layout update.

The topic disclosure remembers only its open/closed UI preference in this browser tab (`sessionStorage`); it does not save chat messages or evidence. Topic selection/paging uses the existing navigation snapshot mechanism.

### All Issues prototypes

The selector and URLs use this order:

1. `/issues` — title, tags and the last attached exchange; vote, then the viewer's own comments.
2. `/issues/p2` — title and a collapsible last exchange (starts open); vote, then the viewer's own comments.
3. `/issues/p3` — title, description, a collapsible last exchange (starts closed) and vote. No comments.
4. `/issues/p4` — title, tags, description and vote. No conversation or comments.
5. `/issues/p5` — title only.
6. `/issues/p6` — title, tags, description, vote and the shared comment thread; totals appear after voting.

Each prototype is one `IssueCard` entry in `prototypeOptions` (`src/lib/issue-prototypes.ts`): heading (title or none), tags, description, conversation, and participation (`none`, `vote`, `personal` or `public`). A new prototype is normally a new entry plus a `src/routes/issues/pN/` route; the server loads only what the card needs. "Description" is the issue's explanation ("What happened, and what would you prefer?"), falling back to the legacy description and preferred behavior. Missing titles show "Untitled issue". The former description-heading prototype (P7) and Interested / Not interested prototype (P8) are retired; `/issues/p7` and `/issues/p8` redirect to `/issues` with their search, topic and sort.

Every card, in every prototype, has a **•••** menu. It holds the private **Interested / Not interested** preference (formerly Prototype 8, now retired) and, when the viewer may manage the issue, **Edit issue** (owner) and **Delete issue** (owner or admin). Edit and Delete no longer appear as separate card buttons; admin **Hide** stays in the card footer. My Issues cards use the same menu with only Edit and Delete. Ownership uses the existing `owns_case` check for the visible page, and owner deletion uses the existing guarded delete RPCs, so this change needs no migration.

On every card, vote totals stay hidden until the viewer votes (P6's shared-thread totals are removed server-side for viewers without a ballot). P2's last exchange sits in a toggle that starts open; P3's starts closed. P5 has no voting on the card. Comment authors' votes appear only as the green (wanted) or red (unwanted) info button; the thumb icons were removed. No migration is needed.

The reorder requires no migration. Existing prototype migrations remain prerequisites for their features. All variants share issues, votes, canonical detail pages and normal account permissions. [Implementation and return-navigation notes](docs/review/issue-prototypes.md).

### Issue page

`/issues/[id]` leads with the issue's topic (linking to All Issues filtered by it), the contributor's classification, a headline (the title, or the first sentence of the explanation) with its tags underneath, then the byline, **What happened**, the attached conversation and **Your judgment**. Others' reasoning appears after voting (see above). **Manage issue** (Edit, Delete, admin Hide) and the Charter reference move to a sticky sidebar from 1024px and stack below on phones. No migration is needed.

### Conversation attachment workflow

**Continue to issue** in Chatbot opens the form immediately with the whole conversation attached. **Choose messages to include**, inside the read-only attachment, opens the existing continuous exchange picker. Continue to issue then returns the chosen section to the form, preserving the combined explanation, title, tags and classification. **Back to chat** restores full history and the unsent chat draft for continued conversation. Back from the picker without confirming retains the previous attachment. Chat context stays in memory only and is discarded when leaving this flow or after a successful submission. Historical issue evidence remains immutable. Classification/vote labels throughout the interface use **Wanted behavior / Unwanted behavior**; stored `good`/`bad` enum values are unchanged.

### Personal comments and conversation prototypes

P3 (`/issues/p3`) now retains the participant’s own comments on the card, including after reload. P4 (`/issues/p4`) adds only the most recent attached user/assistant exchange, using the same bubbles as detail. P2 (`/issues/p2`) displays the title saved on the issue; P1 (`/issues`) displays its saved tags. Missing titles show “Untitled issue”; missing tags are omitted. Hardcoded editorial examples are no longer used by the interface. No AI calls are added. All use the same underlying contributions, and detail/P6 threads still show the shared discussion.

Apply `supabase/migrations/20261215030000_personal_comments_and_previews.sql` after the previous migrations before deploying. No Prisma table changes or new environment settings are required. See [personal comment, evidence and editorial-data notes](docs/review/personal-comments-and-conversations.md).

### Optional issue details

The form combines description and preferred behavior into **What happened, and what would you prefer?**, an optional explanation. **Title** and comma-separated **Tags** are also optional; new submissions can leave all three empty. Behavior classification and attached conversation remain required. **Choose messages to include** now sits inside the attached conversation panel with its message count, and selecting retains all form values.

Apply `supabase/migrations/20261217010000_optional_issue_details.sql` before deploying. It adds the optional fields and owner-bound writer, keeps legacy data/client compatibility, and adds database search support for title/tags/explanation. No new environment variables. [Field limits, historical editing, permissions and topic-grouping behavior](docs/review/optional-issue-details.md).

Apply `supabase/migrations/20261217020000_saved_issue_metadata.sql` after the optional-details migration. It fills historical null explanations with exactly `description + "\n" + improvement`, preserving original source fields, evidence, votes, timestamps and versions. Explicit modern explanations (including cleared fields) are not overwritten. Legacy-client saves also synchronize this combined representation. Titles and tags use the existing issue-row columns; no additional schema or environment settings are needed.

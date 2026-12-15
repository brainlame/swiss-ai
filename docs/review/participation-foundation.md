# Participation foundation review

This foundation reuses Supabase verified sessions, current admin membership, immutable selected chat evidence, the existing vote categories, unified comment records, ranked browsing, the topic leaderboard, atomic grouping, profiles and the tutorial’s existing completion key. No alternative navigation or preference-synthesis prototype is included.

## Participant interface

- Home: **Better AI starts with a conversation.** “Explore real situations. Judge what works. Share what you’d prefer.”
- Purpose: **What do we want from AI?** “The Apertus Charter describes expectations for AI behavior. Concrete examples help us understand what those expectations mean in everyday situations.”
- Participation: “Judge examples, explain your view, or submit your own issue. Your contributions can reveal preferences, disagreements, exceptions, and concerns beyond the existing articles.”
- Scope: “This project is associated with Apertus. Contributions do not automatically change the official Charter or train a model, and changes to the Charter are not guaranteed.”
- Starters: **Start with an example.** “Explore a situation. Share what you would want the AI to do.” “Selected for discussion, not an endorsement of the behavior or anyone’s judgment.” Each item has a description-derived title, an editorial or shortened-description summary, and **View issue**.
- Reflection: “Draw on your own experiences, identities, and everyday life. What would you want an AI to do in a situation that matters to you?”
- Empty starters: **Examples are being curated.** “For now, explore All Issues or try a conversation of your own.” Actions: **Browse All Issues**, **Open Chatbot**.
- Reference: **Apertus Charter · [stored count] articles.** “Optional reference. Select an article title to expand its full text.” The stored titles, previews, text and sample markers are rendered as escaped text. Independent expandable articles work by keyboard.
- Overview: existing leaderboard, **Search issues**, **Sort by**, **Topic**. Filters apply immediately. Compact summaries show classification, dates, initials, totals, and **View issue**. Eligible vote breakdowns remain visible; the full discussion appears on detail only.
- Detail: **Contributor’s description**, **Attached conversation**, **What the contributor would prefer**, **Judgments and discussion**. Historical screenshot evidence remains available. **Try your own example** opens Chatbot without sending anything or copying evidence.
- Issue form: **Behavior**, **Description**, **What would you prefer?** The last helper says: “Explain what you’d want the AI to do and why. It need not fit an existing Charter article.” No required article or screenshot field is added. Historical article associations remain intact.
- Comments: “Why did you judge this response this way?” and “What would you prefer the AI to do instead?” stay above the composer while typing. **Comment label** is optional and independent of votes: Wanted behavior / Unwanted behavior / Mixed / depends / No label. The initial label follows the current ballot; drafts and manual choices are retained. Existing labels never change with later ballots.
- Comments are immediately visible, oldest roots first, with stable timestamp/ID pagination; replies are chronological within their root. **Show all comments**, **Load more comments**, and reply pagination bound the display. A newly posted comment is shown immediately without skipping older unloaded records. The original current-vote thumb is separate from the immutable explanation label; its existing vote-to-reveal privacy rule remains.
- Hidden issue: a neutral unavailable page for participants. Hidden comment: **Comment hidden by moderation**. No internal reason is returned publicly.

## Admin workflows

Use **Curate examples** (`/starters`) to add existing published issue URLs/IDs, optionally edit a separate summary, move entries, remove entries and save. Hidden entries are labeled in this editor but omitted from the public collection. Concurrent edits fail with a reload instruction. Curation does not insert examples or change original submissions.

**Hide issue** / **Hide comment** opens a confirmation requiring an **Internal reason**. Cancel is safe. **Moderation** (`/moderation`) filters issues/comments and hidden/visible status, shows private audit history, and offers Restore. Permanent **Delete issue** remains separate and confirmed. Current admin membership is checked on every privileged server request and again by database RPCs. Revoked admins cannot recover privileged counts from a saved overview snapshot.

**Regenerate topics** is operational. Confirmation sends the same filtered text fields as the shared CLI pipeline. **Synthesize cases** is disabled with **Coming soon** and has no side effects. The run history shows Running/Succeeded/Failed, completion time, issue count and sanitized failures. Topic generation is never triggered by ordinary participation.

## Setup and implementation decisions

Apply the four `20261211*.sql` migrations in order, after all existing migrations, then deploy. Supabase SQL is authoritative. There are no new environment variables. The existing private `DATABASE_URL` and `OPENROUTER_API_KEY` are needed only for topic generation; existing Auth/Storage and account-deletion configuration still applies. See the root README for exact admin commands and deployment details.

The Charter migration stores the full reference text previously shown by this app. It replaces only exact original seed samples and preserves customized stored article text. Issue IDs and stable URLs do not depend on topic membership. Editorial summaries, source contributions, topic assignments, and moderation records remain separate. Prisma describes the new tables and columns; SQL adds RLS, authorized/redacted RPCs, Auth foreign keys, deferrable order uniqueness, audit triggers and validated snapshot publication.

Starter revisions contain membership, order and editorial summaries. A signed-in account has one minimal presentation row per revision, accumulating only cards that entered its viewport. No transcripts or external analytics are collected. Source IDs remain in private run history even if a later grouping changes assignments.

No durable worker mechanism was configured in this deployment. Topic generation is therefore an awaited, tracked request, with a 240-second model-work budget inside the existing 300-second Vercel limit. Larger jobs can run explicitly with `npm run topics -- regenerate` from a trusted long-lived backend. The shared lock prevents overlap; repeatable-read preparation and a final corpus comparison prevent partial/stale publication. An interrupted worker is detected when status is checked after its lock is released. Previous successful topics remain published until a full replacement commits.

Automatic filtering cannot guarantee that prose is free of sensitive information. Transcripts/screenshots are excluded, common identifiers are filtered, and suspected secrets/confidential markers stop the whole run. This existing constraint is unchanged; the optional reviewed CLI workflow remains available. No live model requests or production-data mutations were used for verification.

App evidence images now recheck visibility on each request, without cached signed evidence URLs. Previously issued Storage signed links may survive until expiry; moderation cannot recall already downloaded public material. Account/sign-out controls remain in the header, separate from bottom navigation.

## Tutorial copy

The revised tutorial keeps the original account completion/dismissal key. It launches only through the existing new-email-verification trigger or explicit Replay tutorial. Every bubble shows its main step number, a progress bar across bubbles, and Skip tour. The user performs all real actions. Missing targets offer continuation/exit; missing starters explain the alternative. Action bubbles keep the current control clickable; the Charter bubble is positioned above its heading.

### Step 1: Your experience matters

The Apertus Charter describes expectations for AI behavior. This project, associated with Apertus, explores what people want in real situations—including disagreements and exceptions. Your contributions may inform later work, but do not automatically change the official Charter or train a model.

### Step 2: Explore an example

Open a starter example with View issue. These examples invite discussion; selection is not an endorsement.

### Step 2: Read the conversation

Read the attached messages as evidence of what happened. Consider the situation and what you would want the AI to do.

### Step 3: Share a judgment

Wanted behavior means you would want the AI to respond this way; unwanted means you would not. Votes are real contributions. You can continue without voting.

### Step 3: Explain your view

Why did you judge this response this way? What would you prefer the AI to do instead? The optional comment label is independent of your vote. Comments are public, real contributions; you can skip writing one.

### Step 4: Explore more

Open All Issues to explore more situations.

### Step 4: Find related issues

Search, choose a topic, or change the sort order. Filters apply immediately.

### Step 4: A closer look

Each summary opens a full issue with its evidence, judgments, and comments. Your place is kept when you return.

### Step 5: Try your own example

Open Chatbot to explore a situation from your own life. Your current conversation will stay as it is.

### Step 5: Start a conversation

Type “hi” or any message, then tap Send. This is a simulated chatbot. Nothing is submitted as an issue yet.

### Step 5: Choose a moment

Select Submit an issue to choose the part of your conversation you want to share.

### Step 5: Select the evidence

Choose First exchange and Last exchange. All highlighted messages between them will be attached, including both ends.

### Step 5: Continue to the form

Select Continue to issue. The selected conversation becomes read-only evidence. You can return to Chatbot to revise the selection.

### Step 5: Your judgment

Choose wanted or unwanted behavior. This is your view of the example; others can disagree.

### Step 5: What happened?

Describe the behavior and why this situation matters to you.

### Step 5: What would you prefer?

Explain what you would want the AI to do and why. Your concern need not fit an existing Charter article.

### Step 5: Submit a real issue

Submit issue publishes a real contribution with your selected chat. Check it for personal information first. Only practicing? Choose Skip creating.

### Step 5: Your example is shared

Your issue is now available for others to judge and discuss. Next, find the optional Charter reference.

### Step 6: The Charter is a reference

Explore the stored Apertus Charter articles on Home. Select an article title to expand its full text and select it again to collapse. Contributions can also raise concerns beyond these articles.

When no starter exists: “Starter examples are being curated. Browse All Issues to read an example, or continue to learn how to make your own.”

Controls: Start tour; Next for informational bubbles; Skip example; Skip creating; Finish. Contribution controls retain their actual app labels. The tutorial never automatically sends, votes, comments or submits.

## Screenshots

All screens below use disposable synthetic issues and accounts from the local test adapter, not participant data.

![Home and purpose](screenshots/home-desktop.png)

![Curated starter collection](screenshots/starter-examples-desktop.png)

![Existing overview and compact summaries](screenshots/overview-desktop.png)

![Compact issue summaries](screenshots/compact-summaries-desktop.png)

![Read-only conversation evidence, mobile dark mode](screenshots/issue-mobile-dark.png)

![Immediately visible shared discussion, mobile dark mode](screenshots/discussion-mobile-dark.png)

![Tutorial reference bubble above the Charter heading on mobile](screenshots/tutorial-reference-mobile.png)

![Admin moderation with private synthetic reasons](screenshots/moderation-desktop.png)

## Verification and limits

Verified locally on December 11, 2026:

- Formatting, TypeScript/Svelte (zero warnings/errors), Prisma validation, Node production build and Vercel production build.
- 144 unit tests and 52 real PostgreSQL integration tests. Four optional hosted Supabase tests were skipped because no isolated hosted test credentials were configured.
- A full 148-scenario browser regression across desktop/mobile and light/dark, followed by 68 targeted scenarios after final cache/curation hardening. These cover 152 distinct scenario/screen/theme combinations in total. Checked-in Playwright scenario bodies and assertions ran in a standalone Playwright harness because this desktop environment's test-worker wrapper did not exit reliably.
- Starter membership/order, editorial separation, revisions, presented IDs, empty state, hidden entries, curation conflicts, direct permission denial and fresh role revocation.
- Optional article submission/editing, read-only selected evidence, real submission validation, public chronological comments, independent labels, safe rendering, retry/idempotency, replies and owner deletion.
- Public search/topic/sort/pagination, loaded-page/scroll return navigation, changed-revision invalidation for both overview and My Issues, and restricted counts after admin revocation.
- Hide/restore, private audit reasons, placeholder redaction, hidden source/Storage restrictions, permanent deletion with cleanup retry, shared-record preservation, and disabled preference synthesis.
- Full-corpus mocked topic grouping, success/failure/run history, provider-preflight failure, overlap lock, stale snapshot rejection, search/topic pagination and preservation of prior published results. No live OpenRouter call was made.
- Tutorial new-account trigger, real starter exploration, skipping contributions/creation, missing starters, successful real submission of synthetic evidence, replay, returning-user dismissal, keyboard operation and a simulated compact mobile keyboard viewport.
- Upgrade of representative pre-existing synthetic accounts, admin membership, evidence, comments, votes, article associations and customized article text without loss.

Managed Supabase Auth/email delivery, hosted PostgREST/Storage transport and deployed Vercel execution were not exercised. Browser Auth/file transport was a fixture; database permissions and SQL functions ran on real disposable PostgreSQL. Apply migrations to the intended project and perform an isolated hosted smoke check before inviting participants. No production accounts, contributions or evidence were modified. Starter examples remain intentionally unconfigured until a team admin curates existing issues.

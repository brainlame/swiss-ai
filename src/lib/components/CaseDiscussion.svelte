<script lang="ts">
  import type { IssuePrototype } from '#lib/issue-prototypes.js';
  import { onMount, untrack } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import type { Comment, Discussion, Vote } from '#lib/discussion.js';
  import CommentThread from '#lib/components/CommentThread.svelte';
  let {
    prototype = null,
    mode = null,
    revealAfterVote = false,
    caseId,
    initial,
    signedIn,
    onvote,
    sample = false,
    isAdmin = false,
  }: {
    // Set by All Issues cards; the detail page leaves both null.
    prototype?: IssuePrototype | null;
    mode?: 'vote' | 'personal' | 'public' | null;
    // Issue page: keep others' comments behind a "vote first" panel.
    revealAfterVote?: boolean;
    caseId: string;
    initial: Discussion | null;
    signedIn: boolean;
    sample?: boolean;
    isAdmin?: boolean;
    onvote?: () => void;
  } = $props();
  // On All Issues cards (any mode) totals stay hidden until this viewer votes.
  // 'vote' and 'personal' cards list only the viewer's own comments.
  const onCard = $derived(mode !== null);
  const personal = $derived(mode === 'personal' || mode === 'vote');
  let discussion = $state<Discussion | null>(untrack(() => initial));
  let revealed = $state(false);
  const showThread = $derived(
    !revealAfterVote || revealed || !!discussion?.my_vote,
  );
  let ready = $state(false),
    voting = $state(false),
    refreshing = $state(false),
    error = $state('');
  $effect(() => {
    discussion = initial;
  });
  let explain = $state(false),
    notice = $state('');
  let now = $state(Date.now());
  onMount(() => {
    ready = true;
    const timer = setInterval(() => (now = Date.now()), 60000);
    return () => clearInterval(timer);
  });
  const endpoint = $derived('/api/issues/' + caseId + '/discussion');
  const totalVotes = $derived(
    discussion?.total_votes ??
      (discussion?.upvotes ?? 0) + (discussion?.downvotes ?? 0),
  );
  const totalComments = $derived(
    discussion?.total_comments ??
      (discussion?.comment_count ?? 0) +
        (discussion?.threads.wanted.comment_count ?? 0) +
        (discussion?.threads.unwanted.comment_count ?? 0),
  );
  // Personal prototypes reveal totals only after this viewer has voted.
  const canViewResults = $derived(
    (discussion?.can_view_results ?? !!discussion?.my_vote) &&
      (!onCard || !!discussion?.my_vote),
  );
  const upPercent = $derived(
    totalVotes ? Math.round((discussion!.upvotes / totalVotes) * 100) : 0,
  );
  const signIn = $derived(
    '/signin?next=' + encodeURIComponent(page.url.pathname + page.url.search),
  );
  async function read<T>(params = ''): Promise<T> {
    const query = new URLSearchParams(params);
    if (prototype) query.set('prototype', String(prototype));
    const response = await fetch(endpoint + (query.size ? '?' + query : ''));
    const result = await response.json();
    if (!response.ok)
      throw new Error(
        result.message ?? 'Could not load the discussion. Please retry.',
      );
    return result;
  }
  async function mutate(body: unknown) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.message ?? 'Could not save. Please retry.');
    return result as { saved: boolean; id: string; comment?: Comment | null };
  }
  async function refresh() {
    discussion = await read<Discussion>();
  }
  async function retrySummary() {
    if (refreshing) return;
    refreshing = true;
    error = '';
    try {
      await refresh();
    } catch (e) {
      error = (e as Error).message;
    } finally {
      refreshing = false;
    }
  }
  async function vote(value: Vote) {
    if (!signedIn) {
      await goto(signIn);
      return;
    }
    if (voting || !discussion) return;
    const selected = discussion.my_vote === value ? 0 : value;
    voting = true;
    error = '';
    try {
      await mutate({ action: 'vote', value: selected });
      discussion.my_vote = selected;
      if (mode === 'personal') {
        explain = selected !== 0;
        notice = '';
      }
      if (!selected && (onCard || !isAdmin))
        discussion.can_view_results = false;
      onvote?.();
      try {
        const saved = await read<Discussion>();
        discussion = saved;
      } catch {
        error =
          'Your vote was saved, but the totals could not refresh. Retry loading the discussion.';
      }
    } catch (e) {
      error = (e as Error).message;
    } finally {
      voting = false;
    }
  }
</script>

<section class="case-discussion" aria-label="Issue voting and discussion">
  {#if discussion}
    <div class="discussion-panel">
      <div
        class="vote-choices"
        data-tour="judgment"
        role="group"
        aria-label="How would you classify this behavior?"
      >
        <button
          type="button"
          class="vote-choice upvote"
          class:selected={discussion.my_vote === 1}
          aria-pressed={discussion.my_vote === 1}
          disabled={!ready || voting}
          onclick={() => vote(1)}
          ><svg
            aria-hidden="true"
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            ><path
              d="M7 10v11H3V10h4Zm0 10h11a2 2 0 0 0 2-1.6l1-6A2 2 0 0 0 19 10h-5l.8-4.3A2.3 2.3 0 0 0 12.5 3L7 10"
            /></svg
          ><span>Wanted behavior</span></button
        >
        <button
          type="button"
          class="vote-choice downvote"
          class:selected={discussion.my_vote === -1}
          aria-pressed={discussion.my_vote === -1}
          disabled={!ready || voting}
          onclick={() => vote(-1)}
          ><svg
            aria-hidden="true"
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            ><path
              transform="rotate(180 12 12)"
              d="M7 10v11H3V10h4Zm0 10h11a2 2 0 0 0 2-1.6l1-6A2 2 0 0 0 19 10h-5l.8-4.3A2.3 2.3 0 0 0 12.5 3L7 10"
            /></svg
          ><span>Unwanted behavior</span></button
        >
      </div>
      {#if canViewResults}
        <div
          class="vote-bar"
          role="img"
          aria-label={`${discussion.upvotes} votes for wanted behavior and ${discussion.downvotes} votes for unwanted behavior`}
        >
          <span
            class="vote-bar-up"
            style:width={`${totalVotes ? upPercent : 0}%`}
          ></span>
          <span
            class="vote-bar-down"
            style:width={`${totalVotes ? 100 - upPercent : 0}%`}
          ></span>
        </div>
      {/if}
      {#if !onCard || canViewResults}<div class="vote-summary">
          {#if canViewResults}<span class="upvote-count"
              >{discussion.upvotes}
              wanted behavior ·
              {upPercent}%</span
            ><span class="downvote-count"
              >{discussion.downvotes}
              unwanted behavior · {totalVotes ? 100 - upPercent : 0}%</span
            >
          {/if}
        </div>
      {/if}
      {#if voting}<p class="sr-only" role="status">Saving vote…</p>{/if}
      {#if mode !== 'vote' && !showThread}<div
          class="discussion-gate"
          data-tour="comment-guidance"
        >
          <p>
            Vote to see how others judged this
            issue and read their reasoning{totalComments
              ? ` (${totalComments} ${totalComments === 1 ? 'comment' : 'comments'})`
              : ''}.
          </p>
          <button
            type="button"
            class="text-button"
            disabled={!ready}
            onclick={() => (revealed = true)}>Show the discussion</button
          >
        </div>
      {:else if mode !== 'vote'}<div class="unified-comments">
          <CommentThread
            pageSize={mode === 'public' ? 5 : 10}
            ownOnly={personal}
            showComposer={!personal || explain}
            onposted={() => {
              explain = false;
              notice = 'Explanation posted.';
            }}
            {caseId}
            initial={discussion}
            currentVote={discussion.my_vote}
            {isAdmin}
            side="general"
            {signedIn}
            {now}
            {ready}
            {signIn}
            {read}
            {mutate}
          />
        </div>{/if}
      {#if notice}<p role="status">{notice}</p>{/if}
    </div>
  {:else}<p class="discussion-error">
      Voting and comments are temporarily unavailable.
    </p>{/if}
  {#if error}<p class="discussion-error" role="alert">{error}</p>{/if}
  {#if !discussion || error}<button
      type="button"
      class="comment-action"
      disabled={!ready || refreshing}
      onclick={retrySummary}
      >{refreshing ? 'Loading…' : 'Retry discussion'}</button
    >{/if}
</section>

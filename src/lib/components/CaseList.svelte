<script lang="ts">
  import {
    cardFor,
    myIssuesCard,
    prototypeOptions,
    type IssuePrototype,
  } from '#lib/issue-prototypes.js';
  import IssueSummary from '#lib/components/IssueSummary.svelte';
  import SynthesizeTopics from '#lib/components/SynthesizeTopics.svelte';
  import LineIcon from '#lib/components/LineIcon.svelte';
  import IssueOverview from '#lib/components/IssueOverview.svelte';
  import type {
    IssueOverview as Overview,
    RankingCursor,
  } from '#lib/issue-overview.js';

  import { onMount, onDestroy, untrack } from 'svelte';
  import { goto, snapshot } from '$app/navigation';
  import { page, navigating } from '$app/state';
  import type { CaseSummary, Constitution } from '#lib/types.js';
  let {
    data,
  }: {
    data: {
      variant?: IssuePrototype;
      interests?: Record<string, string>;
      items: CaseSummary[];
      hasMore: boolean;
      query: string;
      mine: boolean;
      isAdmin?: boolean;
      constitutions: Constitution[];
      overview?: Overview | null;
      revision?: string | null;
      topics?: { id: string; name: string }[];
      hasUnclassified?: boolean;
      nextCursor?: RankingCursor | null;
    };
  } = $props();
  let interests = $state<Record<string, string | null>>(
    untrack(() => data.interests ?? {}),
  );
  let items = $state<CaseSummary[]>(untrack(() => data.items)),
    hasMore = $state(untrack(() => data.hasMore)),
    busy = $state(false),
    message = $state('');
  let deletionNotice = $state('');
  let revision = $state(untrack(() => data.revision ?? null));
  let latestRevision = $state<string | null>(null),
    forceStale = $state(false),
    activity = $state(0);
  let nextCursor = $state(untrack(() => data.nextCursor ?? null));
  let topics = $state(untrack(() => data.topics ?? []));
  let hasUnclassified = $state(untrack(() => data.hasUnclassified ?? false));
  const variant = $derived(data.variant ?? 1);
  const overviewPath = $derived(
    data.mine
      ? '/my-issues'
      : variant === 1
        ? '/issues'
        : '/issues/p' + variant,
  );
  const selectedSort = $derived(
    page.url.searchParams.get('sort') ?? 'trending',
  );
  const selectedTopic = $derived(page.url.searchParams.get('topic') ?? '');
  const rankingChanged = $derived(
    !data.mine &&
      (forceStale || (!!latestRevision && latestRevision !== revision)),
  );
  let ready = $state(false);
  onMount(() => {
    ready = true;
  });
  let generation = 0;
  $effect(() => {
    const fresh = data;
    generation++;
    items = fresh.items;
    interests = fresh.interests ?? {};
    topics = fresh.topics ?? [];
    hasUnclassified = fresh.hasUnclassified ?? false;
    revision = fresh.revision ?? null;
    latestRevision = null;
    forceStale = false;
    nextCursor = fresh.nextCursor ?? null;
    hasMore = fresh.hasMore;
    message = '';
    busy = false;
  });
  const active = $derived(
    !!page.url.searchParams.get('q') ||
      !!page.url.searchParams.get('constitution') ||
      (!data.mine && (!!selectedTopic || selectedSort !== 'trending')) ||
      (data.mine && page.url.searchParams.get('sort') === 'oldest'),
  );
  let filters: HTMLFormElement;
  let filterTimer: ReturnType<typeof setTimeout>;
  onDestroy(() => clearTimeout(filterTimer));
  function applyFilters(form: HTMLFormElement, topic?: string) {
    clearTimeout(filterTimer);
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      if (typeof value === 'string' && value.trim())
        params.set(key, value.trim());
    }
    if (topic) params.set('topic', topic);
    const pathname = overviewPath;
    void goto(pathname + (params.size ? '?' + params : ''), {
      reset: false,
    });
  }
  function filterInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const form = event.currentTarget as HTMLFormElement;
    clearTimeout(filterTimer);
    if (input.type === 'search')
      filterTimer = setTimeout(() => applyFilters(form), 300);
    else applyFilters(form);
  }
  async function more() {
    if (busy || !items.length || rankingChanged) return;
    busy = true;
    message = '';
    const current = generation;
    try {
      const params = new URLSearchParams(data.query);
      if (!data.mine) params.set('prototype', String(variant));
      const last = items[items.length - 1];
      if (data.mine) {
        params.set('time', last.created_at);
        params.set('cursor', last.id);
        params.set('mine', 'true');
      } else if (nextCursor)
        for (const [key, value] of Object.entries(nextCursor))
          params.set(key, String(value));
      const response = await fetch('/api/issues?' + params);
      const result = await response.json();
      if (response.status === 409) {
        if (current === generation) forceStale = true;
        return;
      }
      if (!response.ok)
        throw new Error(result.message ?? 'Could not load more issues.');
      if (current !== generation) return;
      const ids = new Set(items.map((c) => c.id));
      items = [
        ...items,
        ...result.items.filter((c: CaseSummary) => !ids.has(c.id)),
      ];
      interests = { ...interests, ...result.interests };
      hasMore = result.hasMore;
      nextCursor = result.nextCursor;
    } catch (e) {
      if (current === generation)
        message = (e as Error).message + ' Try again.';
    } finally {
      if (current === generation) busy = false;
    }
  }
  async function refreshRanking() {
    if (busy) return;
    busy = true;
    message = '';
    const current = generation;
    try {
      const params = new URLSearchParams(data.query);
      if (!data.mine) params.set('prototype', String(variant));
      else params.set('mine', 'true');
      for (const key of [
        'time',
        'cursor',
        'upvotes',
        'revision',
        'offset',
        'asof',
      ])
        params.delete(key);
      const response = await fetch('/api/issues?' + params);
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message ?? 'Could not refresh issues.');
      if (current !== generation) return;
      interests = result.interests ?? {};
      items = result.items;
      topics = result.topics;
      hasUnclassified = result.hasUnclassified;
      interests = { ...interests, ...result.interests };
      hasMore = result.hasMore;
      nextCursor = result.nextCursor;
      revision = result.revision;
      latestRevision = result.revision;
      forceStale = false;
      activity++;
    } catch (e) {
      if (current === generation)
        message = (e as Error).message + ' Try again.';
    } finally {
      if (current === generation) busy = false;
    }
  }
  function capture() {
    return {
      path: page.url.pathname,
      actor: page.data.tutorialAccount,
      admin: data.isAdmin,
      y: window.scrollY,
      query: page.url.search,
      interests: $state.snapshot(interests),
      items: $state.snapshot(items),
      hasMore,
      nextCursor,
      revision,
    };
  }
  async function restore(saved: ReturnType<typeof capture>) {
    if (
      !saved ||
      saved.path !== page.url.pathname ||
      saved.query !== page.url.search ||
      saved.actor !== page.data.tutorialAccount ||
      saved.admin !== data.isAdmin
    )
      return;
    await import('svelte').then(({ tick }) => tick());
    if (saved.revision !== null && saved.revision === data.revision) {
      items = saved.items;
      interests = { ...saved.interests, ...data.interests };
      hasMore = saved.hasMore;
      nextCursor = saved.nextCursor;
      revision = saved.revision;
      await import('svelte').then(({ tick }) => tick());
      window.scrollTo({ top: saved.y, behavior: 'instant' });
    } else if (!data.mine) {
      // Rebuild the loaded window from fresh authorized rows after activity.
      // Never restore cached content that may have been hidden or deleted.
      const current = generation;
      const location = page.url.href;
      busy = true;
      try {
        while (hasMore && nextCursor && items.length < saved.items.length) {
          const params = new URLSearchParams(data.query);
          params.set('prototype', String(variant));
          for (const [key, value] of Object.entries(nextCursor))
            params.set(key, String(value));
          const response = await fetch('/api/issues?' + params);
          const result = await response.json();
          if (current !== generation || location !== page.url.href) return;
          if (!response.ok)
            throw new Error('The issue list changed. Refresh to continue.');
          const ids = new Set(items.map((item) => item.id));
          items = [
            ...items,
            ...result.items.filter((item: CaseSummary) => !ids.has(item.id)),
          ];
          interests = { ...interests, ...result.interests };
          hasMore = result.hasMore;
          nextCursor = result.nextCursor;
          revision = result.revision;
        }
        forceStale = false;
        latestRevision = revision;
        await import('svelte').then(({ tick }) => tick());
        if (location === page.url.href)
          window.scrollTo({ top: saved.y, behavior: 'instant' });
      } catch (e) {
        if (current === generation) {
          forceStale = true;
          message = (e as Error).message;
        }
      } finally {
        if (current === generation) busy = false;
      }
    } else {
      forceStale = true;
    }
  }

  snapshot({
    id: 'participation-issue-list',
    capture,
    restore: (saved) => void restore(saved),
  });
</script>

<svelte:head
  ><title>{data.mine ? 'My Issues' : 'All Issues'} · Swiss AI</title
  ></svelte:head
>
<div class="page-heading issues-heading">
  <h1>{data.mine ? 'My Issues' : 'All Issues'}</h1>
  {#if !data.mine}<div class="prototype-selector">
      <label class="sr-only" for="prototype">All Issues prototype</label><span
        aria-hidden="true"
        ><LineIcon name="layout" size={17} />Prototype {variant}</span
      ><select
        id="prototype"
        value={String(variant)}
        disabled={!ready}
        onchange={(e) => {
          const query = new URLSearchParams(page.url.search);
          for (const key of [
            'offset',
            'asof',
            'revision',
            'time',
            'cursor',
            'prototype',
          ])
            query.delete(key);
          const v = Number(e.currentTarget.value);
          void goto(
            (v === 1 ? '/issues' : '/issues/p' + v) +
              (query.size ? '?' + query : ''),
          );
        }}
        >{#each prototypeOptions as option}<option value={String(option.id)}
            >{option.id} · {option.label}</option
          >{/each}</select
      >
    </div>{/if}
</div>
{#if page.url.searchParams.has('deleted')}<p
    class="notice success"
    role="status"
  >
    Issue deleted.
  </p>{/if}
{#if !data.mine}<div class="browse-tools">
    <IssueOverview
      initial={data.overview ?? null}
      refreshKey={activity}
      onfilter={(topic) => {
        applyFilters(filters, topic);
        filters
          .querySelector<HTMLSelectElement>('#topic-filter')
          ?.focus({ preventScroll: true });
      }}
      onrevision={(value) => {
        if (!revision || BigInt(value) >= BigInt(revision))
          latestRevision = value;
      }}
    /><a class="my-issues-link" href="/my-issues"
      ><LineIcon name="person" size={17} />My Issues</a
    >
  </div>{/if}
{#if !data.mine && data.isAdmin}
  <div class="admin-issue-controls">
    <a href="/moderation">Moderation</a><a href="/starters">Curate examples</a>
    <SynthesizeTopics
      onPublished={async () => {
        activity++;
        await goto(page.url.href, {
          refreshAll: true,
          replace: true,
          reset: false,
        });
      }}
    />
  </div>
{/if}
<form
  bind:this={filters}
  class="filter-bar"
  data-tour="issue-filters"
  data-ready={ready}
  oninput={filterInput}
  onsubmit={(event) => {
    event.preventDefault();
    applyFilters(event.currentTarget);
  }}
  method="GET"
  action={overviewPath}
>
  <div class="search-control">
    <label class="sr-only" for="search">Search issues</label>
    <div class="search-input">
      <LineIcon name="search" size={19} /><input
        id="search"
        disabled={!ready}
        type="search"
        name="q"
        maxlength="200"
        placeholder="Search issues"
        value={page.url.searchParams.get('q') ?? ''}
      />
    </div>
  </div>
  {#if !data.mine}
    <div>
      <label for="issue-sort">Sort by</label>
      <select
        disabled={!ready}
        id="issue-sort"
        name="sort"
        value={selectedSort}
      >
        <option value="trending">Trending</option>
        <option value="discussed">Widely discussed</option>
        <option value="controversial">Controversial</option>
      </select>
    </div>
  {/if}
  {#if !data.mine}
    <div>
      <label for="topic-filter">Topic</label>
      <select
        disabled={!ready}
        id="topic-filter"
        name="topic"
        value={selectedTopic}
      >
        <option value="">All topics</option>
        {#each topics as topic (topic.id)}
          <option value={topic.id}>{topic.name}</option>
        {/each}
        {#if hasUnclassified || selectedTopic === 'unclassified'}
          <option value="unclassified">Unclassified</option>
        {/if}
        {#if selectedTopic && selectedTopic !== 'unclassified' && !topics.some((topic) => topic.id === selectedTopic)}
          <option value={selectedTopic}>Unavailable topic</option>
        {/if}
      </select>
    </div>
  {/if}
  {#if data.mine}<div>
      <label for="sort">Sort by</label><select
        disabled={!ready}
        id="sort"
        name="sort"
        value={page.url.searchParams.get('sort') ?? 'newest'}
        ><option value="newest">Newest first</option><option value="oldest"
          >Oldest first</option
        ></select
      >
    </div>
  {/if}
  <noscript><button class="button" type="submit">Apply</button></noscript
  >{#if active}<a class="reset-link" href={overviewPath}>Reset filters</a>{/if}
</form>
{#if deletionNotice}<p class="notice success" role="status">
    {deletionNotice}
  </p>{/if}
<div
  aria-busy={!!navigating.to}
  class="results-heading"
  data-tour={data.mine ? undefined : 'issue-list'}
>
  <span class="feed-label"
    ><LineIcon name={data.mine ? 'edit' : 'people'} size={19} />{data.mine
      ? 'Your contributions'
      : selectedSort === 'discussed'
        ? 'Widely discussed issues'
        : selectedSort === 'controversial'
          ? 'Controversial issues'
          : 'Trending issues'}</span
  >{#if !data.mine}<span class="ranking-note"
      >{selectedSort === 'discussed'
        ? 'Most comments'
        : selectedSort === 'controversial'
          ? 'Closest vote margins'
          : 'Votes and recency'}</span
    >{:else if items.length}<a href="/chatbot">Open Chatbot</a>{/if}
</div>
{#if rankingChanged}<div class="ranking-refresh" role="status">
    <span>New activity. Refresh to see the latest issues.</span><button
      type="button"
      class="button secondary"
      disabled={busy}
      onclick={refreshRanking}>{busy ? 'Refreshing…' : 'Refresh issues'}</button
    >
  </div>{/if}
{#if items.length}<div
    class="case-grid discussion-feed"
    data-sveltekit-preload-data="false"
  >
    {#each items as item (item.id)}<IssueSummary
        {item}
        card={data.mine ? myIssuesCard : cardFor(variant)}
        prototype={data.mine ? null : variant}
        interest={interests[item.id] ?? null}
        onInterest={(value) => {
          interests = { ...interests, [item.id]: value };
        }}
        mine={data.mine}
        isAdmin={!data.mine && data.isAdmin}
        onChanged={async (notice) => {
          deletionNotice = notice ?? 'Issues updated.';
          forceStale = true;
          activity++;
          await refreshRanking();
        }}
      />{/each}
  </div>{:else}<div class="empty-state">
    <div class="empty-symbol">
      <LineIcon name={active ? 'search' : 'edit'} size={26} />
    </div>
    <h2>
      {active
        ? 'No matching issues'
        : data.mine
          ? 'You haven’t submitted any issues.'
          : 'No issues yet.'}
    </h2>
    <p>
      {active
        ? 'Try another search or topic.'
        : data.mine
          ? 'Start a chat and share an exchange to see it here.'
          : 'Start a conversation in Chatbot to contribute the first issue.'}
    </p>
    <a class="button" href={active ? overviewPath : '/chatbot'}
      >{active ? 'Reset filters' : 'Open Chatbot'}</a
    >
  </div>{/if}
{#if message}<p class="notice error" role="alert">{message}</p>{/if}
{#if hasMore}<div class="load-more">
    <button
      class="button secondary"
      onclick={more}
      disabled={busy || !ready || rankingChanged}
      >{busy ? 'Loading more…' : 'Load more'}</button
    >
  </div>{/if}

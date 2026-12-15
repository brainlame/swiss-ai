<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Avatar from '#lib/components/Avatar.svelte';
  import { date, behaviorLabel, type CaseSummary } from '#lib/types.js';
  import DeleteIssue from '#lib/components/DeleteIssue.svelte';
  import ModerateContribution from '#lib/components/ModerateContribution.svelte';
  let {
    item,
    mine = false,
    isAdmin = false,
    onChanged,
  }: {
    item: CaseSummary;
    mine?: boolean;
    isAdmin?: boolean;
    onChanged: (message?: string) => Promise<void>;
  } = $props();
  const href = $derived(
    '/issues/' + item.id + (item.status === 'deleting' ? '/edit' : ''),
  );
  const short = (text: string, size: number) =>
    text.length > size
      ? text.slice(0, size).replace(/\s+\S*$/, '') + '…'
      : text;
  function open(event: MouseEvent) {
    if (
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault();
      void goto(href, {
        state: { issueReturn: page.url.pathname + page.url.search },
      });
    }
  }
</script>

<article class="case-card issue-summary" aria-label="Citizen issue">
  <div class="case-card-top">
    {#if item.is_sample}<span class="sample-label">Sample issue</span>{/if}<span
      class="behavior-label"
      class:good={item.behavior === 'good'}>{behaviorLabel(item.behavior)}</span
    >{#if item.constitution_number}<span class="pill"
        >Article {item.constitution_number}</span
      >{/if}
  </div>
  <h2><a {href} onclick={open}>{short(item.description, 90)}</a></h2>
  <p>{short(item.description, 220)}</p>
  <div class="case-meta">
    <span class="profile-identity"
      ><Avatar src={item.avatar_url} />{item.author ?? 'Name not set'}</span
    ><time datetime={item.created_at}>{date(item.created_at)}</time>
  </div>
  {#if item.discussion}<p class="helper">
      {item.discussion.total_votes ?? 0} votes · {item.discussion
        .total_comments ?? 0} comments
    </p>{/if}
  {#if item.discussion?.can_view_results}<p class="vote-summary">
      <span class="upvote-count">{item.discussion.upvotes} wanted</span><span
        class="downvote-count">{item.discussion.downvotes} unwanted</span
      >
    </p>{/if}
  {#if item.status === 'deleting'}<p class="notice">Deletion pending</p>{/if}
  <div class="case-card-footer">
    {#if isAdmin}<ModerateContribution
        id={item.id}
        kind="issue"
        excerpt={item.description}
        onSaved={() => onChanged('Issue hidden.')}
      /><DeleteIssue
        id={item.id}
        description={item.description}
        onDeleted={() => onChanged('Issue deleted.')}
      />{/if}{#if mine}<a href={'/issues/' + item.id + '/edit'}>Edit issue</a
      >{/if}<a class="button secondary open-issue" {href} onclick={open}
      >View issue</a
    >
  </div>
</article>

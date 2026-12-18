<script lang="ts">
  import { editableExplanation, issueLabel } from '#lib/issue-details.js';
  import ConversationPreview from '#lib/components/ConversationPreview.svelte';
  import PrototypeParticipation from '#lib/components/PrototypeParticipation.svelte';
  import IssueMenu from '#lib/components/IssueMenu.svelte';
  import {
    myIssuesCard,
    type IssueCard,
    type IssuePrototype,
  } from '#lib/issue-prototypes.js';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { behaviorLabel, type CaseSummary } from '#lib/types.js';
  import ModerateContribution from '#lib/components/ModerateContribution.svelte';
  let {
    item,
    card = myIssuesCard,
    prototype = null,
    interest = null,
    onInterest = () => {},
    mine = false,
    isAdmin = false,
    onChanged,
  }: {
    item: CaseSummary;
    card?: IssueCard;
    prototype?: IssuePrototype | null;
    interest?: string | null;
    onInterest?: (value: string | null) => void;
    mine?: boolean;
    isAdmin?: boolean;
    onChanged: (message?: string) => Promise<void>;
  } = $props();
  const href = $derived(
    '/issues/' +
      item.id +
      (item.status === 'deleting' ? '/edit' : '') +
      '?returnTo=' +
      encodeURIComponent(page.url.pathname + page.url.search),
  );
  const description = $derived(
    card.description ? editableExplanation(item).trim() : '',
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
  <IssueMenu
    caseId={item.id}
    initial={interest}
    onSaved={onInterest}
    showInterest={!mine}
    editHref={mine || item.owned ? '/issues/' + item.id + '/edit' : null}
    canDelete={mine || !!item.owned || isAdmin}
    deleteDescription={issueLabel(item)}
    onDeleted={() => onChanged('Issue deleted.')}
  />
  <div class="case-card-top">
    <span
      class="behavior-label"
      class:good={item.behavior === 'good'}
      class:neutral={!item.behavior}>{behaviorLabel(item.behavior)}</span
    >
  </div>
  {#if card.heading === 'title'}
    <h2 class="prototype-title">
      <a {href} onclick={open}>{item.title?.trim() || 'Untitled issue'}</a>
    </h2>
  {:else if card.heading === 'explanation'}
    <h2>
      <a {href} onclick={open}
        >{short(
          (item.explanation ?? item.improvement) ||
            item.title?.trim() ||
            'View the attached conversation',
          240,
        )}</a
      >
    </h2>
  {/if}
  {#if card.tags && item.tags?.length}<ul
      class="prototype-tags"
      aria-label="Issue tags"
    >
      {#each item.tags as tag}<li class="pill">
          {tag}
        </li>{/each}
    </ul>{/if}
  {#if description}<p class="prototype-description">
      {short(description, 600)}
    </p>{/if}
  {#if card.conversation !== 'none'}<ConversationPreview
      transcript={item.conversation_preview}
      mode={card.conversation}
    />{/if}
  {#if item.status === 'deleting'}<p class="notice">Deletion pending</p>{/if}
  <div class="case-card-footer issue-summary-actions">
    {#if isAdmin}<ModerateContribution
        id={item.id}
        kind="issue"
        excerpt={issueLabel(item)}
        onSaved={() => onChanged('Issue hidden.')}
      />{/if}
  </div>
  {#if prototype && card.participation !== 'none'}<PrototypeParticipation
      {prototype}
      mode={card.participation}
      {item}
      isAdmin={!!isAdmin}
    />{/if}
  <div class="issue-summary-open">
    <a class="button secondary open-issue" {href} onclick={open}
      >View more details</a
    >
  </div>
</article>

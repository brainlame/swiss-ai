<script lang="ts">
  import { issueLabel } from '#lib/issue-details.js';
  import ChatEvidence from '#lib/components/ChatEvidence.svelte';
  import { prototypeTitle, prototypeTags } from '#lib/prototype-editorial.js';
  import PrototypeParticipation from '#lib/components/PrototypeParticipation.svelte';
  import InterestMenu from '#lib/components/InterestMenu.svelte';
  import {
    previewHeading,
    isPersonalPrototype,
    type IssuePrototype,
  } from '#lib/issue-prototypes.js';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { behaviorLabel, type CaseSummary } from '#lib/types.js';
  import DeleteIssue from '#lib/components/DeleteIssue.svelte';
  import ModerateContribution from '#lib/components/ModerateContribution.svelte';
  let {
    item,
    variant = 1,
    interest = null,
    onInterest = () => {},
    mine = false,
    isAdmin = false,
    onChanged,
  }: {
    item: CaseSummary;
    variant?: IssuePrototype;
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
  {#if variant === 4}<InterestMenu
      caseId={item.id}
      initial={interest}
      onSaved={onInterest}
    />{/if}
  <div class="case-card-top">
    <span class="behavior-label" class:good={item.behavior === 'good'}
      >{behaviorLabel(item.behavior)}</span
    >
  </div>
  <!-- <p class="issue-preview-label">
    {variant === 5 && item.description?.trim()
      ? 'What happened'
      : 'Preferred behavior'}
  </p> -->
  {#if variant === 7}
    <h2 class="prototype-title">
      <a {href} onclick={open}
        >{item.title?.trim() || prototypeTitle(item.id)}</a
      >
    </h2>
  {:else if variant < 6}
    <h2>
      <a {href} onclick={open}
        >{short(
          previewHeading(
            item.explanation ?? item.description,
            item.explanation ?? item.improvement,
            variant,
          ) ||
            item.title?.trim() ||
            'View the attached conversation',
          240,
        )}</a
      >
    </h2>
  {/if}
  {#if variant === 8}<ul class="prototype-tags" aria-label="Issue tags">
      {#each item.tags?.length ? item.tags : prototypeTags(item.id) as tag}<li
          class="pill"
        >
          {tag}
        </li>{/each}
    </ul>{/if}
  {#if variant >= 6}
    {#if item.conversation_preview?.length}<ChatEvidence
        transcript={item.conversation_preview}
      />
    {:else}<p class="helper">
        No conversation attached. Open the issue to view its evidence.
      </p>{/if}
  {/if}
  {#if item.status === 'deleting'}<p class="notice">Deletion pending</p>{/if}
  <div class="case-card-footer issue-summary-actions">
    {#if isAdmin}<ModerateContribution
        id={item.id}
        kind="issue"
        excerpt={issueLabel(item)}
        onSaved={() => onChanged('Issue hidden.')}
      /><DeleteIssue
        id={item.id}
        description={issueLabel(item)}
        onDeleted={() => onChanged('Issue deleted.')}
      />{/if}{#if mine}<a href={'/issues/' + item.id + '/edit'}>Edit issue</a
      >{/if}
  </div>
  {#if variant === 2 || isPersonalPrototype(variant)}<PrototypeParticipation
      {variant}
      {item}
      isAdmin={!!isAdmin}
    />{/if}
  <div class="issue-summary-open">
    <a class="button secondary open-issue" {href} onclick={open}
      >View more details</a
    >
  </div>
</article>

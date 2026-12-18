<script lang="ts">
  import { issueLabel } from '#lib/issue-details.js';
  import { overviewReturn } from '#lib/issue-prototypes.js';
  import ModerateContribution from '#lib/components/ModerateContribution.svelte';
  import { invalidateAll } from '$app/navigation';
  import IssueDetail from '#lib/components/IssueDetail.svelte';
  import Avatar from '#lib/components/Avatar.svelte';
  import DeleteIssue from '#lib/components/DeleteIssue.svelte';
  import { goto } from '$app/navigation';
  import CaseDiscussion from '#lib/components/CaseDiscussion.svelte';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { enhance } from '$app/forms';
  import { date } from '#lib/types.js';
  let { data, form } = $props();
  let confirmDialog: HTMLDialogElement;
  let imageDialog: HTMLDialogElement;
  let ready = $state(false);
  onMount(() => (ready = true));
  let selected = $state(0),
    deleting = $state(false);
  const constitution = $derived(
    data.constitutions.find((c) => c.number === data.item.constitution_number),
  );
  function enlarge(index: number) {
    selected = index;
    imageDialog.showModal();
  }
</script>

<svelte:head><title>A citizen issue · Swiss AI</title></svelte:head>
<div class="detail-layout">
  <div class="detail-main">
    <a
      class="back-link"
      href={data.returnTo}
      data-sveltekit-preload-data="false"
      onclick={(e) => {
        if (
          page.state.issueReturn &&
          overviewReturn(page.state.issueReturn) === page.state.issueReturn &&
          overviewReturn(page.state.issueReturn) === data.returnTo &&
          history.length > 1
        ) {
          e.preventDefault();
          history.back();
        }
      }}
    >
      {data.returnTo.startsWith('/my-issues') ? 'My Issues' : 'All Issues'}</a
    >
    <div class="detail-top">
      {#if data.item.is_sample}<span class="sample-label">Sample issue</span
        >{/if}
      {#if data.item.constitution_number}<span class="pill"
          >Article {data.item.constitution_number}</span
        >{/if}<span class="muted"
        ><span class="profile-identity"
          ><Avatar src={data.item.avatar_url} />{data.item.author ??
            'Name not set'}</span
        >
        ·
        <time datetime={data.item.created_at}>{date(data.item.created_at)}</time
        ></span
      >
    </div>
    <h1>{data.item.title?.trim() || 'Issue details'}</h1>

    {#if data.item.status === 'hidden'}<p class="notice">
        Hidden · Admin preview
      </p>{/if}
    <IssueDetail item={data.item} />
    {#if data.cleanupWarning}<p class="notice" role="status">
        Your changes were saved. Old images will be removed shortly.
      </p>{/if}
    {#if form?.message}<p class="notice error" role="alert">
        {form.message}
      </p>{/if}
    {#if data.item.status === 'deleting'}<p class="notice error">
        This issue is hidden while image deletion is pending. Retry deletion
        below.
      </p>{/if}
    {#if data.item.screenshots.length}<section class="detail-section">
        <h2>Chatbot screenshots</h2>
        <p class="helper">Select a screenshot to enlarge it.</p>
        <div class="evidence-grid">
          {#each data.item.screenshots as screenshot, i}<button
              class="evidence-button"
              disabled={!ready}
              onclick={() => enlarge(i)}
              aria-label={'Enlarge screenshot ' + (i + 1)}
              ><img
                src={screenshot.url}
                alt={'Chatbot screenshot ' + (i + 1)}
              /><span>Screenshot {i + 1} </span></button
            >{/each}
        </div>
      </section>{/if}
    {#if data.item.status === 'published'}<section
        class="detail-discussion-section"
        aria-labelledby="discussion-title"
      >
        <h2 id="discussion-title">Judgments and discussion</h2>
        {#key data.item.id}<CaseDiscussion
            caseId={data.item.id}
            initial={data.discussion}
            sample={data.item.is_sample}
            signedIn={!!page.data.signedIn}
            isAdmin={data.isAdmin}
          />{/key}
      </section>{/if}
    {#if data.owns || data.isAdmin}<div class="owner-actions">
        {#if data.owns}
          <a class="button secondary" href={'/issues/' + data.item.id + '/edit'}
            >Edit issue</a
          >{/if}
        {#if data.isAdmin}
          <ModerateContribution
            id={data.item.id}
            kind="issue"
            hidden={data.item.status === 'hidden'}
            excerpt={issueLabel(data.item)}
            onSaved={invalidateAll}
          />
          <DeleteIssue
            id={data.item.id}
            description={issueLabel(data.item)}
            onDeleted={() => goto('/issues?deleted=1')}
          />
        {:else}<button
            class="text-button danger-text"
            disabled={!ready}
            onclick={() => confirmDialog.showModal()}>Delete issue</button
          >{/if}
      </div>{/if}
  </div>
  {#if constitution}<aside class="constitution-aside">
      <span class="pill">Article {constitution?.number}</span>
      <details class="issue-charter-reference">
        <summary>Apertus Charter · Article {constitution.number}</summary>
        <p>{constitution.text}</p>
      </details>
      {#if constitution.is_sample}<span class="sample-label"
          >Sample reference</span
        >{/if}<a href="/">Explore the Charter </a>
    </aside>{/if}
</div>
<dialog
  class="image-dialog"
  bind:this={imageDialog}
  aria-label="Enlarged screenshot"
>
  <button
    class="dialog-close icon-button"
    autofocus
    onclick={() => imageDialog.close()}
    aria-label="Close enlarged screenshot">✕</button
  >{#if data.item.screenshots[selected]}<img
      src={data.item.screenshots[selected].url}
      alt={'Enlarged chatbot screenshot ' + (selected + 1)}
    />{/if}
  <div class="image-controls">
    <button
      class="button secondary"
      disabled={selected === 0}
      onclick={() => selected--}>Previous</button
    ><span>{selected + 1} / {data.item.screenshots.length}</span><button
      class="button secondary"
      disabled={selected === data.item.screenshots.length - 1}
      onclick={() => selected++}>Next</button
    >
  </div>
</dialog>
<dialog
  bind:this={confirmDialog}
  class="confirm-dialog"
  aria-labelledby="delete-heading"
>
  <h2 id="delete-heading">Delete this issue?</h2>
  <p class="citizen-text">{issueLabel(data.item).slice(0, 200)}</p>
  <p>
    This removes your issue and all its attached evidence. This action cannot be
    undone.
  </p>
  <form
    method="POST"
    action="?/delete"
    use:enhance={() => {
      deleting = true;
      return async ({ update }) => {
        await update();
        deleting = false;
        confirmDialog?.close();
      };
    }}
  >
    <div class="dialog-actions">
      <button
        type="button"
        class="button secondary"
        disabled={deleting}
        onclick={() => confirmDialog.close()}>Keep issue</button
      ><button class="button danger" disabled={deleting}
        >{deleting ? 'Deleting…' : 'Delete issue'}</button
      >
    </div>
  </form>
</dialog>

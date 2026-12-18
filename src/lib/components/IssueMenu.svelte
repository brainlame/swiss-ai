<script lang="ts">
  import { untrack, onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import DeleteIssue from '#lib/components/DeleteIssue.svelte';
  // One "•••" menu per issue card: a private Interested / Not interested
  // preference for everyone, plus Edit and Delete when the viewer may manage
  // the issue (owners edit; owners and admins delete).
  let {
    caseId,
    initial,
    onSaved,
    showInterest = true,
    editHref = null,
    canDelete = false,
    deleteDescription = '',
    onDeleted = async () => {},
  }: {
    caseId: string;
    initial: string | null;
    onSaved: (value: string | null) => void;
    showInterest?: boolean;
    editHref?: string | null;
    canDelete?: boolean;
    deleteDescription?: string;
    onDeleted?: () => void | Promise<void>;
  } = $props();
  let ready = $state(false);
  onMount(() => {
    ready = true;
  });
  $effect(() => {
    value = initial;
  });
  let value = $state(untrack(() => initial));
  let pending = $state(false),
    message = $state(''),
    failure = $state('');
  let menu = $state<HTMLDetailsElement>();
  let deleter = $state<ReturnType<typeof DeleteIssue>>();
  const manage = $derived(!!editHref || canDelete);
  function close(focus = false) {
    if (menu) {
      menu.open = false;
      if (focus) menu.querySelector('summary')?.focus();
    }
  }
  function confirmDelete() {
    close();
    deleter?.open();
  }
  async function save(next: string | null) {
    if (pending) return;
    if (!page.data.signedIn) {
      await goto(
        '/signin?next=' +
          encodeURIComponent(page.url.pathname + page.url.search),
      );
      return;
    }
    pending = true;
    failure = '';
    message = '';
    try {
      const response = await fetch('/api/issues/' + caseId + '/interest', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ value: next }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message ?? 'Could not save. Retry.');
      value = result.value;
      onSaved(value);
      message = next === null ? 'Preference cleared.' : 'Preference saved.';
      close(true);
    } catch (e) {
      failure = (e as Error).message;
    } finally {
      pending = false;
    }
  }
  function keys(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      if (!menu) return;
      menu.open = true;
      const controls = Array.from(
        menu.querySelectorAll<HTMLElement>(
          '.issue-menu-options button:not(:disabled), .issue-menu-options a[href]',
        ),
      );
      const index = controls.indexOf(document.activeElement as HTMLElement);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? controls.length - 1
            : (index + (event.key === 'ArrowUp' ? -1 : 1) + controls.length) %
              controls.length;
      controls[next]?.focus();
    }
  }
</script>

<svelte:window
  onclick={(e) => {
    if (menu && !menu.contains(e.target as Node)) close();
  }}
  onfocusin={(e) => {
    if (menu && !menu.contains(e.target as Node)) close();
  }}
/>
{#if showInterest || manage}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions (Keyboard navigation for native disclosure menu.) -->
  <details class="issue-menu" bind:this={menu} onkeydown={keys}>
    <summary aria-label="Issue options">•••</summary>
    <div class="issue-menu-options">
      {#if showInterest}<div
          class="issue-menu-group"
          role="group"
          aria-label="Private interest preference"
        >
          <p class="helper">Only you can see this.</p>
          <button
            type="button"
            aria-pressed={value === 'interested'}
            disabled={!ready || pending}
            onclick={() => save('interested')}
            >Interested {value === 'interested' ? '✓' : ''}</button
          >
          <button
            type="button"
            aria-pressed={value === 'not_interested'}
            disabled={!ready || pending}
            onclick={() => save('not_interested')}
            >Not interested {value === 'not_interested' ? '✓' : ''}</button
          >
          {#if value}<button
              type="button"
              disabled={!ready || pending}
              onclick={() => save(null)}>Clear preference</button
            >{/if}
          {#if pending}<p role="status">Saving…</p>{/if}
          {#if failure}<p role="alert">{failure}</p>{/if}
        </div>{/if}
      {#if manage}<div
          class="issue-menu-group issue-menu-manage"
          role="group"
          aria-label="Manage issue"
        >
          {#if editHref}<a href={editHref}>Edit issue</a>{/if}
          {#if canDelete}<button
              type="button"
              class="danger-text"
              disabled={!ready}
              onclick={confirmDelete}>Delete issue</button
            >{/if}
        </div>{/if}
    </div>
  </details>
  {#if canDelete}<DeleteIssue
      bind:this={deleter}
      id={caseId}
      description={deleteDescription}
      showTrigger={false}
      {onDeleted}
      onClosed={() => menu?.querySelector('summary')?.focus()}
    />{/if}
{/if}
{#if message}<span class="sr-only" role="status">{message}</span>{/if}

<script lang="ts">
  import { untrack, onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  let {
    caseId,
    initial,
    onSaved,
  }: {
    caseId: string;
    initial: string | null;
    onSaved: (value: string | null) => void;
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
  let menu: HTMLDetailsElement;
  function close(focus = false) {
    if (menu) {
      menu.open = false;
      if (focus) menu.querySelector('summary')?.focus();
    }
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
      menu.open = true;
      const controls = Array.from(
        menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
      );
      const index = controls.indexOf(
        document.activeElement as HTMLButtonElement,
      );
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
<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Keyboard navigation for native disclosure menu.) -->
<details class="interest-menu" bind:this={menu} onkeydown={keys}>
  <summary aria-label="Interest preference">•••</summary>
  <div
    class="interest-options"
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
  </div>
</details>
{#if message}<span class="sr-only" role="status">{message}</span>{/if}

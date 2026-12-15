<script lang="ts">
  import { onMount } from 'svelte';
  let {
    id,
    kind,
    hidden = false,
    excerpt = '',
    onSaved,
  }: {
    id: string;
    kind: 'issue' | 'comment';
    hidden?: boolean;
    excerpt?: string;
    onSaved: () => Promise<void>;
  } = $props();
  let dialog: HTMLDialogElement;
  let ready = $state(false),
    busy = $state(false),
    reason = $state(''),
    error = $state('');
  onMount(() => (ready = true));
  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    error = '';
    try {
      const response = await fetch('/api/admin/moderation', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, kind, hide: !hidden, reason }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message ?? 'Could not save moderation.');
      dialog.close();
      reason = '';
      await onSaved();
    } catch (e) {
      error = (e as Error).message;
    } finally {
      busy = false;
    }
  }
</script>

<button
  type="button"
  class="text-button"
  disabled={!ready || busy}
  onclick={() => {
    error = '';
    dialog.showModal();
  }}>{hidden ? 'Restore' : 'Hide'} {kind}</button
>
<dialog
  class="confirm-dialog"
  bind:this={dialog}
  aria-label={`${hidden ? 'Restore' : 'Hide'} ${kind}?`}
  oncancel={(e) => {
    if (busy) e.preventDefault();
  }}
>
  <h2>{hidden ? 'Restore' : 'Hide'} {kind}?</h2>
  <p class="citizen-text">{excerpt.slice(0, 160)}</p>
  <p>
    {hidden
      ? 'This makes the contribution visible again.'
      : 'This removes it from public view and keeps the original contribution. The reason is only visible to admins.'}
  </p>
  <form onsubmit={save}>
    {#if !hidden}<label
        >Internal reason<textarea
          bind:value={reason}
          required
          maxlength="500"
          rows="3"
          disabled={busy}></textarea></label
      >{/if}
    {#if error}<p role="alert" class="notice error">{error}</p>{/if}
    <div class="dialog-actions">
      <button
        type="button"
        class="button secondary"
        disabled={busy}
        onclick={() => dialog.close()}>Cancel</button
      ><button class="button" disabled={busy || (!hidden && !reason.trim())}
        >{busy ? 'Saving…' : hidden ? 'Restore' : 'Hide'}</button
      >
    </div>
  </form>
</dialog>

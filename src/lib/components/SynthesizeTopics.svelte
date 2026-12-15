<script lang="ts">
  import { onMount } from 'svelte';
  let { onPublished }: { onPublished: () => Promise<void> } = $props();
  let dialog: HTMLDialogElement;
  let ready = $state(false),
    busy = $state(false),
    message = $state(''),
    success = $state('');
  type Run = {
    id: string;
    status: string;
    started_at: string;
    completed_at: string | null;
    issue_count: number;
    topic_count: number | null;
    failure: string | null;
  };
  let runs = $state<Run[]>([]),
    historyError = $state('');
  let haveHistory = false;
  async function history() {
    try {
      const r = await fetch('/api/admin/topics');
      if (!r.ok) throw new Error();
      const next: Run[] = await r.json();
      const changed =
        haveHistory &&
        next[0]?.status === 'succeeded' &&
        (runs[0]?.id !== next[0].id || runs[0]?.status !== 'succeeded');
      runs = next;
      haveHistory = true;
      historyError = '';
      if (changed) await onPublished();
    } catch {
      historyError = 'Run status is unavailable. Refresh to retry.';
    }
  }
  onMount(() => {
    ready = true;
    void history();
    const timer = setInterval(() => void history(), 5000);
    return () => clearInterval(timer);
  });
  async function publish(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    message = '';
    success = '';
    try {
      const response = await fetch('/api/admin/topics', {
        method: 'POST',
      });
      const result = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(
          result?.message ??
            'The request could not finish. Refresh to check the current topics before retrying.',
        );
      success = `Published ${result.topics} topics for ${result.issues} issues.`;
      dialog.close();
      await onPublished();
    } catch (failure) {
      message = (failure as Error).message;
    } finally {
      busy = false;
      await history();
    }
  }
</script>

<button
  class="button"
  type="button"
  disabled={!ready || busy || runs.some((r) => r.status === 'running')}
  onclick={() => {
    message = '';
    dialog.showModal();
  }}>Regenerate topics</button
>
<button
  class="button secondary"
  disabled
  title="Coming soon"
  aria-label="Synthesize cases"
  >Synthesize cases <span class="helper" aria-hidden="true">Coming soon</span
  ></button
>
{#if runs.length}<div class="topic-run-status" aria-live="polite">
    {#each runs.slice(0, 3) as run}<p>
        <strong
          >{run.status === 'running'
            ? 'Running'
            : run.status === 'succeeded'
              ? 'Succeeded'
              : 'Failed'}</strong
        >
        · {run.issue_count} issues{#if run.completed_at}
          · {new Date(run.completed_at).toLocaleString(
            'en',
          )}{/if}{#if run.failure}<span class="helper">{run.failure}</span>{/if}
      </p>{/each}
  </div>{/if}
{#if historyError}<p role="status" class="helper">{historyError}</p>{/if}
{#if success}<p class="notice success" role="status">{success}</p>{/if}
<dialog
  bind:this={dialog}
  class="confirm-dialog"
  aria-labelledby="synthesis-title"
  oncancel={(event) => {
    if (busy) event.preventDefault();
  }}
>
  <h2 id="synthesis-title">Regenerate topics</h2>
  <p>
    Generate fresh topics from all visible published issues? Descriptions and
    proposed changes are sent to a free AI provider after automatic privacy
    filtering. Filtering cannot catch every personal detail. Chat transcripts
    and screenshots are excluded.
  </p>
  <p>
    This replaces the topic list and assignments for all visible published
    issues. Keep this page open until the run finishes.
  </p>
  <form onsubmit={publish}>
    {#if message}<p class="notice error" role="alert">{message}</p>{/if}
    {#if busy}<div role="status">
        <p>Generating topics… This can take several minutes.</p>
        <progress aria-label="Topic generation in progress"></progress>
      </div>{/if}
    <div class="dialog-actions">
      <button
        class="button secondary"
        type="button"
        disabled={busy}
        onclick={() => dialog.close()}>Cancel</button
      >
      <button class="button" disabled={busy}
        >{busy ? 'Generating…' : 'Regenerate topics'}</button
      >
    </div>
  </form>
</dialog>

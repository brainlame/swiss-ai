<script lang="ts">
  import type { Vote } from '#lib/discussion.js';
  let { vote }: { vote: Vote } = $props();
  let open = $state(false);
  const id = $props.id();
  const message = $derived(
    vote === 1
      ? 'This user voted wanted behavior.'
      : vote === -1
        ? 'This user voted unwanted behavior.'
        : 'This user has no current vote.',
  );
</script>

<span
  class="comment-alignment"
  class:wanted={vote === 1}
  class:unwanted={vote === -1}
>
  {#if vote}<svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      aria-label={vote === 1 ? 'Wanted behavior' : 'Unwanted behavior'}
      role="img"
      ><path
        transform={vote === -1 ? 'rotate(180 12 12)' : undefined}
        d="M7 10v11H3V10h4Zm0 10h11a2 2 0 0 0 2-1.6l1-6A2 2 0 0 0 19 10h-5l.8-4.3A2.3 2.3 0 0 0 12.5 3L7 10"
      /></svg
    >{:else}<span class="vote-neutral">No vote</span>{/if}
  <button
    type="button"
    class="alignment-info"
    aria-label="About this user's vote"
    aria-expanded={open}
    aria-controls={id}
    onclick={() => (open = !open)}
    onkeydown={(event) => {
      if (event.key === 'Escape') open = false;
    }}
    ><svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      width="17"
      height="17"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      ><circle cx="10" cy="10" r="8" /><path d="M10 9.5v4M10 6.5v.1" /></svg
    ></button
  >
  {#if open}<span {id} class="alignment-tooltip" role="status">{message}</span
    >{/if}
</span>

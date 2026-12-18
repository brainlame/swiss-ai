<script lang="ts">
  // The info button's colour (green/red) shows the commenter's vote.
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
  {#if !vote}<span class="vote-neutral">No vote</span>{/if}
  <button
    type="button"
    class="alignment-info"
    aria-label={(vote === 1
      ? 'Voted wanted behavior. '
      : vote === -1
        ? 'Voted unwanted behavior. '
        : '') + "About this user's vote"}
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

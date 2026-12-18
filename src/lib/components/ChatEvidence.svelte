<script lang="ts">
  import type { Transcript } from '#lib/chat-evidence.js';
  let {
    transcript,
    onback,
    onselect,
    sample = false,
    backDisabled = false,
  }: {
    transcript: Transcript;
    sample?: boolean;
    onselect?: () => void | Promise<void>;
    onback?: () => void | Promise<void>;
    backDisabled?: boolean;
  } = $props();
</script>

<section
  class="chat-evidence"
  aria-label="Attached conversation"
  data-tour="evidence"
>
  <div class="evidence-heading">
    <h2>Attached conversation</h2>
    <div class="evidence-heading-actions">
      <span>Read-only evidence</span>{#if onback}<button
          type="button"
          class="button secondary"
          disabled={backDisabled}
          onclick={onback}>Back to chat</button
        >{/if}
    </div>
  </div>
  {#if onselect}<div class="evidence-selection-control">
      <span class="helper">{transcript.length} messages included</span>
      <button
        type="button"
        class="text-button"
        data-tour="select-messages"
        disabled={backDisabled}
        onclick={onselect}>Choose messages to include</button
      >
    </div>{/if}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (Long, read-only transcripts need a keyboard-focusable scroll area.) -->
  <div
    class="evidence-bubbles"
    tabindex="0"
    role="group"
    aria-label="Conversation messages"
  >
    {#each transcript as message, i (i)}
      <article
        class="evidence-bubble"
        class:evidence-prompt={message.role === 'user'}
        aria-label={message.role === 'user'
          ? 'Attached user message'
          : 'Attached chatbot response'}
      >
        <h3>
          {message.role === 'user'
            ? onback
              ? 'You'
              : 'Participant'
            : 'Chatbot'}
        </h3>
        <p>{message.text}</p>
      </article>
    {/each}
  </div>
</section>

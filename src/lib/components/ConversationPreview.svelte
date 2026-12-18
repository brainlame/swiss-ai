<script lang="ts">
  // The last attached exchange on an All Issues card: always visible
  // ('shown') or inside a toggle that starts open ('expanded') or closed
  // ('collapsed').
  import ChatEvidence from '#lib/components/ChatEvidence.svelte';
  import type { Transcript } from '#lib/chat-evidence.js';
  import type { CardConversation } from '#lib/issue-prototypes.js';
  let {
    transcript,
    mode,
  }: {
    transcript: Transcript | undefined;
    mode: Exclude<CardConversation, 'none'>;
  } = $props();
</script>

{#if !transcript?.length}
  {#if mode === 'shown'}<p class="helper">
      No conversation attached. Open the issue to view its evidence.
    </p>{/if}
{:else if mode === 'shown'}<ChatEvidence {transcript} />
{:else}<details class="exchange-toggle" open={mode === 'expanded'}>
    <summary>Last exchange</summary>
    <ChatEvidence {transcript} />
  </details>{/if}

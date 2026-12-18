<script lang="ts">
  // The body of an issue page: the contributor's account, then the evidence.
  import { editableExplanation } from '#lib/issue-details.js';
  import ChatEvidence from '#lib/components/ChatEvidence.svelte';
  import { evidenceFor } from '#lib/chat-evidence.js';
  import type { CaseRecord } from '#lib/types.js';
  let { item }: { item: CaseRecord } = $props();
  const explanation = $derived(editableExplanation(item).trim());
  const transcript = $derived(evidenceFor(item));
</script>

{#if explanation}<section class="issue-account" aria-labelledby="account-title">
    <h2 id="account-title">What happened</h2>
    <p class="citizen-text">{explanation}</p>
  </section>{/if}
{#if transcript}<ChatEvidence {transcript} sample={item.is_sample} />{/if}

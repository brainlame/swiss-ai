<script lang="ts">
  import { editableExplanation } from '#lib/issue-details.js';
  import ChatEvidence from '#lib/components/ChatEvidence.svelte';
  import { evidenceFor } from '#lib/chat-evidence.js';
  import { behaviorLabel, date, type CaseRecord } from '#lib/types.js';
  let { item }: { item: CaseRecord } = $props();
  const explanation = $derived(editableExplanation(item));
  const transcript = $derived(evidenceFor(item));
</script>

<p
  class="behavior-label"
  class:good={item.behavior === 'good'}
  class:neutral={!item.behavior}
>
  {behaviorLabel(item.behavior)}
</p>
{#if item.version > 2}<p class="helper">Updated {date(item.updated_at)}</p>{/if}
{#if explanation.trim()}<section class="detail-section">
    <h2>What happened and what the contributor would prefer</h2>
    <p class="citizen-text">{explanation}</p>
  </section>{/if}
{#if item.tags?.length}<ul class="prototype-tags" aria-label="Issue tags">
    {#each item.tags as tag}<li class="pill">{tag}</li>{/each}
  </ul>{/if}
{#if transcript}<ChatEvidence {transcript} sample={item.is_sample} />{/if}

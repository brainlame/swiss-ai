<script lang="ts">
  import ChatEvidence from '#lib/components/ChatEvidence.svelte';
  import { evidenceFor } from '#lib/chat-evidence.js';
  import { behaviorLabel, date, type CaseRecord } from '#lib/types.js';
  let { item }: { item: CaseRecord } = $props();
  const transcript = $derived(evidenceFor(item));
</script>

<p class="behavior-label" class:good={item.behavior === 'good'}>
  {behaviorLabel(item.behavior)}
</p>
{#if item.version > 2}<p class="helper">Updated {date(item.updated_at)}</p>{/if}
<section class="detail-section">
  <h2>Contributor’s description</h2>
  <p class="citizen-text">{item.description}</p>
</section>
{#if transcript}<ChatEvidence {transcript} sample={item.is_sample} />{/if}
<section class="detail-section">
  <h2>What the contributor would prefer</h2>
  <p class="citizen-text">{item.improvement}</p>
</section>

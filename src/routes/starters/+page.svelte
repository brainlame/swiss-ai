<script lang="ts">
  import { enhance } from '$app/forms';
  import { untrack } from 'svelte';
  let { data, form } = $props();
  let entries = $state<
    { id: string; title: string; summary: string; status?: string }[]
  >(untrack(() => data.collection.items.map((i) => ({ ...i }))));
  let busy = $state(false);
  function move(index: number, direction: number) {
    const next = [...entries];
    [next[index], next[index + direction]] = [
      next[index + direction],
      next[index],
    ];
    entries = next;
  }
</script>

<svelte:head><title>Curate starter examples · Swiss AI</title></svelte:head>
<a class="back-link" href="/">Home</a>
<h1>Curate starter examples</h1>
<p>
  Add published issues in the order participants should explore them. Editorial
  summaries don’t change the original submission.
</p>
<form
  method="POST"
  action="?/lookup"
  class="filter-bar"
  use:enhance={() => {
    busy = true;
    return async ({ update }) => {
      await update({ reset: false });
      busy = false;
      if (form?.candidate && !entries.some((i) => i.id === form.candidate.id))
        entries = [...entries, form.candidate];
    };
  }}
>
  <label
    >Issue URL or ID<input
      name="issue"
      required
      placeholder="/issues/…"
    /></label
  ><button class="button secondary" disabled={busy || entries.length >= 20}
    >Add issue</button
  >
</form>
{#if form?.message}<p class="notice error" role="alert">
    {form.message}
  </p>{/if}{#if form?.saved}<p class="notice success" role="status">
    Collection saved.
  </p>{/if}
<form
  method="POST"
  action="?/save"
  use:enhance={() => {
    busy = true;
    return async ({ update }) => {
      await update({ reset: false });
      busy = false;
    };
  }}
>
  <input type="hidden" name="revision" value={data.collection.revision} /><input
    type="hidden"
    name="entries"
    value={JSON.stringify(
      entries.map(({ id, summary }) => ({
        id,
        summary: summary.trim() || null,
      })),
    )}
  />
  {#each entries as entry, i (entry.id)}<article class="moderation-row">
      <h2>{i + 1}. {entry.title}</h2>
      {#if entry.status === 'hidden'}<span class="pill"
          >Hidden · not shown to participants</span
        >{/if}<a href={'/issues/' + entry.id}>View issue</a><label
        >Editorial summary <span class="helper">Optional · 400 characters</span
        ><textarea bind:value={entry.summary} maxlength="400" rows="3"
        ></textarea></label
      >
      <div class="owner-actions">
        <button
          class="button secondary"
          type="button"
          disabled={i === 0 || busy}
          onclick={() => move(i, -1)}
          aria-label={'Move example ' + (i + 1) + ' up'}>Move up</button
        ><button
          class="button secondary"
          type="button"
          disabled={i === entries.length - 1 || busy}
          onclick={() => move(i, 1)}
          aria-label={'Move example ' + (i + 1) + ' down'}>Move down</button
        ><button
          class="text-button"
          type="button"
          disabled={busy}
          onclick={() => (entries = entries.filter((e) => e.id !== entry.id))}
          >Remove</button
        >
      </div>
    </article>{:else}<p>
      No examples selected. Nothing will be designated automatically.
    </p>{/each}
  <button class="button" disabled={busy}
    >{busy ? 'Saving…' : 'Save collection'}</button
  >
</form>

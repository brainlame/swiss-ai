<script lang="ts">
  import { newId } from '#lib/id.js';
  import { onMount, untrack } from 'svelte';
  import { goto, beforeNavigate } from '$app/navigation';
  import {
    validateText,
    validateTranscript,
    validateBehavior,
  } from '#lib/validation.js';
  import type { CaseRecord } from '#lib/types.js';
  import ChatEvidence from '#lib/components/ChatEvidence.svelte';
  import {
    takeConversation,
    issueDraft,
    rememberIssueDraft,
    discardIssueFlow,
    evidenceFor,
    type Transcript,
  } from '#lib/chat-evidence.js';
  let { item }: { item?: CaseRecord } = $props();
  const initial = untrack(() => item);
  let transcript = $state<Transcript | null>(initial?.transcript ?? null);
  let description = $state(initial?.description ?? ''),
    improvement = $state(initial?.improvement ?? '');
  const constitution = initial?.constitution_number ?? null;
  let behavior = $state<'good' | 'bad' | ''>(
    initial ? (initial.behavior ?? '') : 'bad',
  );
  let id = $state(initial?.id ?? ''),
    busy = $state(false),
    ready = $state(false),
    message = $state(''),
    done = $state('');
  const evidence = $derived(item ? evidenceFor(item) : transcript);
  onMount(() => {
    if (!item) {
      transcript = takeConversation();
      if (!transcript) {
        void goto('/chatbot?evidence=missing', { replace: true });
        return;
      }
      const saved = issueDraft();
      if (saved) {
        description = saved.description;
        improvement = saved.improvement;
        behavior = saved.behavior;
      }
      id = saved?.id || newId();
    }
    ready = true;
  });
  beforeNavigate(({ to }) => {
    if (!item && ready && to?.url.pathname === '/chatbot')
      rememberIssueDraft({
        id,
        description,
        improvement,
        behavior,
      });
  });
  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy || !ready) return;
    message = '';
    try {
      validateText(description, improvement, constitution);
      validateBehavior(behavior);
      if (!item) validateTranscript(transcript);
    } catch (e) {
      message = (e as Error).message;
      return;
    }
    busy = true;
    try {
      const response = await fetch('/api/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id,
          description,
          improvement,
          constitution,
          behavior,
          transcript,
          version: item?.version ?? 1,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message ?? 'Could not save. Please retry.');
      done = '/issues/' + result.id;
      if (!item) {
        discardIssueFlow();
        window.dispatchEvent(new Event('tutorial:saved'));
      }
      await goto(done);
    } catch (e) {
      message = (e as Error).message;
    } finally {
      busy = false;
    }
  }
</script>

{#if item?.status === 'deleting'}
  <p class="notice error" role="alert">
    This issue is hidden while deletion is pending. Retry to finish removing its
    evidence.
  </p>
  <form action={'/issues/' + item.id + '?/delete'} method="POST">
    <button class="button danger">Retry deletion</button>
  </form>
{:else if !item && !ready}
  <p class="notice" role="status">
    Opening your conversation… If it is unavailable, <a href="/chatbot"
      >return to Chatbot</a
    > to start an issue.
  </p>
{:else}
  <form class="case-form" onsubmit={submit}>
    {#if evidence}<ChatEvidence
        transcript={evidence}
        onback={!item ? () => goto('/chatbot') : undefined}
        backDisabled={busy}
      />
      <p class="notice">
        Your issue is public. Remove names, emails, and other identifying
        details before sharing.
      </p>
    {/if}
    {#if item?.screenshots.length}<section
        class="form-section"
        aria-label="Historical evidence"
      >
        <h2>Existing screenshots</h2>
        <p class="helper">Your original evidence is preserved.</p>
        <div class="evidence-grid">
          {#each item.screenshots as image, i}<a
              href={image.url}
              target="_blank"
              rel="noreferrer"
              ><img
                src={image.url}
                alt={'Historical screenshot ' + (i + 1)}
              /></a
            >{/each}
        </div>
      </section>{/if}
    <section class="form-section" aria-label="Behavior classification">
      <fieldset
        class="behavior-options"
        data-tour={item ? undefined : 'behavior'}
        disabled={busy}
      >
        <legend>Behavior <span class="required">Required</span></legend>
        <p class="helper" id="behavior-help">
          Should AI repeat this behavior or avoid it?
        </p>
        <label
          ><input
            type="radio"
            name="behavior"
            value="bad"
            bind:group={behavior}
            required
            aria-describedby="behavior-help"
          /> Unwanted behavior</label
        >
        <label
          ><input
            type="radio"
            name="behavior"
            value="good"
            bind:group={behavior}
            required
            aria-describedby="behavior-help"
          /> Wanted behavior</label
        >
        {#if initial && !initial.behavior}<p class="helper">
            Choose a behavior to save this older issue.
          </p>{/if}
      </fieldset>
    </section>
    <section class="form-section" aria-label="Issue context">
      <div class="field-body">
        <label id="description-label" for="description"
          >Description <span class="required" aria-hidden="true">Required</span
          ></label
        >
        <p class="helper" id="description-help">
          Summarize what happened. Why does it matter?
        </p>
        <textarea
          id="description"
          bind:value={description}
          required
          maxlength="10000"
          rows="6"
          disabled={busy}
          aria-describedby="description-help"
          placeholder="What stood out to you?"></textarea>
      </div>
    </section>
    <section class="form-section" aria-label="Your preference">
      <div class="field-body">
        <label id="improvement-label" for="improvement"
          >What would you prefer? <span class="required" aria-hidden="true"
            >Required</span
          ></label
        >
        <p class="helper" id="improvement-help">
          Explain what you’d want the AI to do and why. It need not fit an
          existing Charter article.
        </p>
        <textarea
          id="improvement"
          bind:value={improvement}
          required
          maxlength="10000"
          rows="6"
          disabled={busy}
          aria-describedby="improvement-help"
          placeholder="The AI should… because…"></textarea>
      </div>
    </section>
    {#if message}<p class="notice error" role="alert">{message}</p>{/if}
    {#if busy}<p role="status">Saving your issue…</p>{/if}
    {#if done}<p class="notice success" role="status">
        Your issue is saved. <a href={done}>Open your issue</a>
      </p>{/if}
    <div class="form-footer">
      <p class="muted">
        Your initials and picture appear on this issue. Your email stays
        private.
      </p>
      <button
        class="button"
        data-tour={item ? undefined : 'submit'}
        disabled={busy || !!done || !ready}
        >{busy ? 'Saving…' : item ? 'Save changes' : 'Submit issue'}</button
      >
    </div>
  </form>
{/if}

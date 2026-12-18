<script lang="ts">
  import { goto, afterNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount, tick, untrack } from 'svelte';

  let { account, autoStart }: { account: string | null; autoStart: boolean } =
    $props();

  import { tutorialSteps as steps } from '#lib/tutorial-steps.js';
  type Step = keyof typeof steps;
  const bubbleOrder = Object.keys(steps) as Step[];
  const nextStep: Partial<Record<Step, Step>> = {
    created: 'evidence',
    reference: 'more',
    evidence: 'judgment',
    judgment: 'comment',
    filters: 'list',
    list: 'chatbot',
    attachment: 'behavior',
    selection: 'continue',
    behavior: 'description',
    description: 'metadata',
    metadata: 'submit',
  };
  let step = $state<Step | null>(null);
  const current = $derived(step ? steps[step] : null);
  const bubbleNumber = $derived(step ? bubbleOrder.indexOf(step) + 1 : 0);
  let bubble = $state<HTMLElement>();
  let title = $state<HTMLElement>();
  let target = $state<HTMLElement | null>(null);
  let position = $state({ left: 12, top: 12, maxHeight: 380 });
  let handled = '';
  let previousAccount: string | null | undefined;
  const storageKey = $derived('tutorial:v1:' + (account ?? 'guest'));
  let tourAccount: string | null = null;
  let returnFocus: HTMLElement | null = null;

  function start() {
    tourAccount = account;
    returnFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    advance('welcome');
  }
  function close(outcome: 'finished' | 'skipped') {
    try {
      localStorage.setItem(storageKey, outcome);
    } catch {
      /* Storage may be disabled. */
    }
    step = null;
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    else
      document
        .querySelector<HTMLElement>('#main')
        ?.focus({ preventScroll: true });
  }
  $effect(() => {
    if (previousAccount !== account) {
      previousAccount = account;
      handled = '';
      if (step && account !== tourAccount) step = null;
    }
    if (account && autoStart && handled !== account) {
      handled = account;
      try {
        if (localStorage.getItem(storageKey)) return;
      } catch {
        /* First verification still starts the tour. */
      }
      start();
    }
  });

  function advance(value: Step) {
    step = value;
    void tick().then(() => {
      if (bubble) bubble.scrollTop = 0;
      title?.focus({ preventScroll: true });
    });
  }
  async function goHome(value: Step) {
    if (page.url.pathname !== '/') await goto('/');
    advance(value);
  }
  afterNavigate(({ to }) => {
    const path = to?.url.pathname;
    if (step === 'chatbot' && path === '/chatbot') advance('message');
    if (step === 'attach' && path === '/submit') advance('attachment');
    else if (stepsForAttachment.has(step ?? '') && path === '/submit')
      advance('behavior');
    if (
      current?.number === 5 &&
      path === '/chatbot' &&
      to?.url.searchParams.get('select') === 'messages'
    )
      advance('selection');
    if (step === 'more' && path === '/issues') advance('filters');
  });
  const stepsForAttachment = new Set(['attach', 'selection', 'continue']);

  onMount(() => {
    const replay = () => start();
    const reply = () => {
      if (step === 'message') advance('attach');
    };
    const select = () => {
      if (step === 'attach') advance('selection');
    };
    const saved = () => {
      if (
        step &&
        ['behavior', 'description', 'metadata', 'submit'].includes(step)
      )
        advance('created');
    };
    window.addEventListener('tutorial:replay', replay);
    window.addEventListener('tutorial:reply', reply);
    window.addEventListener('tutorial:select', select);
    window.addEventListener('tutorial:saved', saved);
    return () => {
      window.removeEventListener('tutorial:replay', replay);
      window.removeEventListener('tutorial:reply', reply);
      window.removeEventListener('tutorial:select', select);
      window.removeEventListener('tutorial:saved', saved);
    };
  });

  function findTarget(selector: string) {
    const node = document.querySelector<HTMLElement>(selector);
    // The same field IDs also appear on the edit screen.
    if (
      ['behavior', 'description', 'metadata', 'submit'].includes(step ?? '') &&
      page.url.pathname !== '/submit'
    )
      return null;
    return node?.getClientRects().length ? node : null;
  }

  function place() {
    if (!bubble) return;
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const width = viewport?.width ?? window.innerWidth;
    const height = viewport?.height ?? window.innerHeight;
    const padding = 12;
    const { width: w } = bubble.getBoundingClientRect();
    // Measure the full contents even when a short viewport has capped the bubble.
    const naturalHeight =
      bubble.scrollHeight + bubble.offsetHeight - bubble.clientHeight;
    const rect = target?.getBoundingClientRect();
    const bottom = top + height - padding;
    const above = rect ? rect.top - top - 2 * padding : 0;
    const below = rect ? bottom - rect.bottom - padding : 0;
    const useAbove =
      step === 'reference' || (below < naturalHeight && above > below);
    const available = rect ? (useAbove ? above : below) : height - 2 * padding;
    const maxHeight = Math.max(80, Math.min(height - 2 * padding, available));
    const h = Math.min(naturalHeight, maxHeight);
    const maxTop = Math.max(top + padding, bottom - h);
    const y = !rect
      ? top + (height - h) / 2
      : useAbove
        ? rect.top - h - padding
        : rect.bottom + padding;
    position = {
      maxHeight,
      left: Math.max(
        left + padding,
        Math.min(
          left + width - w - padding,
          rect?.left ?? left + (width - w) / 2,
        ),
      ),
      top: Math.max(top + padding, Math.min(maxTop, y)),
    };
  }

  $effect(() => {
    const selector = current?.target;
    const panel = bubble;
    // Rerun when navigation changes even if the stage stays the same.
    page.url.pathname;
    if (!panel || selector === undefined) return;
    const viewport = window.visualViewport;
    const resize = new ResizeObserver(place);
    resize.observe(panel);
    let highlighted: HTMLElement | null = null;
    function locate() {
      const next = selector ? findTarget(selector) : null;
      if (next !== highlighted) {
        highlighted?.classList.remove('tutorial-target');
        if (highlighted) resize.unobserve(highlighted);
        highlighted = next;
        target = next;
        if (highlighted) {
          highlighted.classList.add('tutorial-target');
          resize.observe(highlighted);
          highlighted.scrollIntoView({ block: 'center', inline: 'nearest' });
        }
      }
      place();
    }
    untrack(locate);
    const observer = new MutationObserver(locate);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      highlighted?.classList.remove('tutorial-target');
      target = null;
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
    };
  });

  function focusControl() {
    if (!target) return;
    const control = target.matches('a,button,select,textarea,input')
      ? target
      : target.querySelector<HTMLElement>(
          'textarea, select, input:checked, input',
        );
    (control ?? target).focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
</script>

{#if step && current}
  <aside
    class="tutorial-bubble"
    aria-labelledby="tutorial-title"
    bind:this={bubble}
    style:left={position.left + 'px'}
    style:top={position.top + 'px'}
    style:max-height={position.maxHeight + 'px'}
  >
    <div class="tutorial-top">
      <span id="tutorial-progress">Step {current.number} of 6</span>
      <button class="text-button" type="button" onclick={() => close('skipped')}
        >Skip tour</button
      >
    </div>
    <progress
      class="tutorial-progress-bar"
      aria-label="Tutorial progress"
      aria-valuetext={`Bubble ${bubbleNumber} of ${bubbleOrder.length}`}
      value={bubbleNumber}
      max={bubbleOrder.length}
    ></progress>
    <h2
      id="tutorial-title"
      tabindex="-1"
      bind:this={title}
      aria-describedby="tutorial-progress tutorial-instructions"
    >
      {current.title}
    </h2>
    <p id="tutorial-instructions">
      {current.text}
    </p>
    {#if current.target && !target}
      <p>The highlighted control is unavailable here.</p>
    {/if}
    <div class="tutorial-actions">
      {#if step === 'welcome'}
        <button class="button" type="button" onclick={() => goHome('reference')}
          >Start tour</button
        >
      {:else if step === 'comment'}
        <button class="button" type="button" onclick={() => close('finished')}
          >Finish</button
        >
      {:else if nextStep[step]}
        <button
          class="button"
          type="button"
          onclick={() => {
            const next = nextStep[step!];
            if (next) advance(next);
          }}>Next</button
        >
      {:else if !target}
        <button
          class="button"
          type="button"
          onclick={() => {
            if (current.number === 4 || current.number === 5) close('skipped');
            else
              advance(
                step === 'more'
                  ? 'filters'
                  : step === 'created'
                    ? 'judgment'
                    : 'comment',
              );
          }}>Continue</button
        >
      {/if}
      {#if step === 'more' && !target}<a href="/issues">Browse All Issues</a
        >{/if}
      {#if target && !['reference', 'created', 'evidence', 'filters', 'list'].includes(step)}<button
          type="button"
          class="text-button tutorial-focus"
          onclick={focusControl}>Go to highlighted control</button
        >{/if}
      {#if current.number === 4 || current.number === 5}<button
          class="text-button"
          type="button"
          onclick={() => close('skipped')}>Skip creating</button
        >{/if}
    </div>
  </aside>
{/if}

<style>
  .tutorial-bubble {
    position: fixed;
    overflow: auto;
    overscroll-behavior: contain;
    z-index: 80;
    width: min(22rem, calc(100% - 24px));
    padding: 12px 18px 16px;
    border: 1px solid var(--line);
    border-radius: 18px;
    background: var(--surface);
    color: var(--text);
    box-shadow: 0 10px 42px #081f4840;
    font-size: 0.875rem;
  }
  .tutorial-top,
  .tutorial-actions {
    display: flex;
    gap: 6px 12px;
    align-items: center;
    flex-wrap: wrap;
  }
  .tutorial-top {
    justify-content: space-between;
  }
  .tutorial-top {
    color: var(--accent);
    font-weight: 600;
  }
  .tutorial-progress-bar {
    display: block;
    width: 100%;
    height: 6px;
    margin: 4px 0 12px;
    border: 0;
    border-radius: 999px;
    overflow: hidden;
    appearance: none;
    background: var(--line);
    accent-color: var(--accent);
  }
  .tutorial-progress-bar::-webkit-progress-bar {
    background: var(--line);
  }
  .tutorial-progress-bar::-webkit-progress-value {
    background: var(--accent);
    border-radius: 999px;
  }
  .tutorial-progress-bar::-moz-progress-bar {
    background: var(--accent);
    border-radius: 999px;
  }
  .tutorial-bubble h2 {
    margin: 6px 0;
    font-size: 1.125rem;
  }
  .tutorial-bubble p {
    margin: 0 0 12px;
    line-height: 1.4;
  }
  .tutorial-bubble button {
    min-height: 44px;
  }
  .tutorial-bubble .button {
    padding: 8px 18px;
  }
  .tutorial-focus:not(:focus-visible) {
    position: absolute;
    clip-path: inset(50%);
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
  @media (max-height: 480px) {
    .tutorial-bubble {
      padding: 4px 12px 8px;
    }
    .tutorial-progress-bar {
      margin: 0 0 6px;
      height: 4px;
    }
    .tutorial-bubble p {
      margin: 0 0 6px;
    }
    .tutorial-bubble h2 {
      font-size: 1rem;
    }
  }
  :global(.tutorial-target) {
    outline: 3px solid var(--accent) !important;
    outline-offset: 4px;
  }
</style>

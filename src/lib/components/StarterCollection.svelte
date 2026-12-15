<script lang="ts">
  let {
    collection,
    signedIn,
    isAdmin = false,
  }: {
    collection: {
      revision: string;
      items: { id: string; title: string; summary: string }[];
    };
    signedIn: boolean;
    isAdmin?: boolean;
  } = $props();
  let seen = $state<string[]>([]),
    recorded = '',
    recording = false,
    message = $state('');
  function observe(node: HTMLElement, id: string) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !seen.includes(id))
          seen = [...seen, id];
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }
  async function record() {
    const ids = collection.items
      .filter((i) => seen.includes(i.id))
      .map((i) => i.id);
    const key = collection.revision + ':' + ids.join(',');
    if (!signedIn || !ids.length || recorded === key || recording) return;
    recording = true;
    message = '';
    try {
      const response = await fetch('/api/starters/presented', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ revision: collection.revision, ids }),
      });
      if (!response.ok) throw new Error();
      recorded = key;
    } catch {
      message =
        'We couldn’t record which examples were shown. You can still explore them.';
    } finally {
      recording = false;
      if (!message) void record();
    }
  }
  $effect(() => {
    collection;
    seen;
    signedIn;
    const timer = setTimeout(() => void record(), 250);
    return () => clearTimeout(timer);
  });
</script>

<section class="starter-section" aria-labelledby="starters-title">
  <div class="section-heading">
    <h2 id="starters-title" data-tour="starters">Start with an example</h2>
    {#if isAdmin}<a href="/starters">Curate examples</a>{/if}
  </div>
  <p>Explore a situation. Share what you would want the AI to do.</p>
  <p class="helper">
    Selected for discussion, not an endorsement of the behavior or anyone’s
    judgment.
  </p>
  <div class="starter-list">
    {#each collection.items as item (item.id)}<article
        class="starter-item"
        use:observe={item.id}
      >
        <h3>{item.title}</h3>
        <p>{item.summary}</p>
        <a
          class="button secondary"
          data-tour="starter-open"
          href={'/issues/' + item.id}>View issue</a
        >
      </article>
    {:else}<div class="empty-state">
        <h3>Examples are being curated</h3>
        <p>For now, explore All Issues or try a conversation of your own.</p>
        <a class="button secondary" href="/issues">Browse All Issues</a>
        <a href="/chatbot">Open Chatbot</a>
      </div>{/each}
  </div>
  <p class="starter-reflection">
    Draw on your own experiences, identities, and everyday life. What would you
    want an AI to do in a situation that matters to you?
  </p>
  <div class="hero-actions">
    <a href="/issues">Explore more issues</a><a
      class="button secondary"
      href="/chatbot">Try your own example</a
    >
  </div>
  {#if message}<p class="helper" role="status">
      {message} <button class="text-button" onclick={record}>Retry</button>
    </p>{/if}
</section>

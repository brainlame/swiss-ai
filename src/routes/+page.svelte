<script lang="ts">
  import StarterCollection from '#lib/components/StarterCollection.svelte';
  import LineIcon from '#lib/components/LineIcon.svelte';
  import AlpineScene from '#lib/components/AlpineScene.svelte';
  let { data } = $props();

  function animatePrinciple(node: HTMLDetailsElement) {
    const summary = node.querySelector('summary')!;
    let expanded = node.open;
    let animation: Animation | null = null;
    function toggle(event: MouseEvent) {
      event.preventDefault();
      expanded = !expanded;
      const from = node.getBoundingClientRect().height;
      animation?.cancel();
      animation = null;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        node.open = expanded;
        return;
      }
      node.open = true;
      const border = node.offsetHeight - node.clientHeight;
      const to = expanded
        ? node.getBoundingClientRect().height
        : summary.getBoundingClientRect().height + border;
      animation = node.animate(
        [{ height: from + 'px' }, { height: to + 'px' }],
        { duration: 180, easing: 'ease-out' },
      );
      animation.onfinish = () => {
        node.open = expanded;
        animation = null;
      };
    }
    summary.addEventListener('click', toggle);
    return {
      destroy() {
        animation?.cancel();
        summary.removeEventListener('click', toggle);
      },
    };
  }
</script>

<svelte:head>
  <title>Home · Swiss AI</title>
  <meta
    name="description"
    content="Explore AI behavior and share what you want AI to do."
  />
</svelte:head>

<section class="hero home-hero">
  <div class="hero-content">
    <h1>Better AI starts<br />with a <em>conversation.</em></h1>
    <p class="hero-copy">
      Explore AI responses and share what you’d like AI to do in everyday
      situations.
    </p>
    <div class="hero-actions">
      {#if !data.signedIn}
        <a class="button" href="/signup">Sign up</a><a
          class="button secondary"
          href="/issues">Browse issues</a
        >
      {:else}
        <a class="button" href="/chatbot">Open Chatbot</a>
        <button
          type="button"
          class="button secondary"
          onclick={() => window.dispatchEvent(new Event('tutorial:replay'))}
          >Replay tutorial</button
        >
      {/if}
    </div>
  </div>
  <div class="hero-art"><AlpineScene /></div>
</section>

<StarterCollection
  collection={data.starters}
  signedIn={data.signedIn}
  isAdmin={data.isAdmin}
/>
<section class="workflow" aria-labelledby="workflow-heading">
  <div class="section-heading">
    <h2 id="workflow-heading">How it works</h2>
  </div>
  <ol class="workflow-steps">
    <li>
      <span class="workflow-icon"><LineIcon name="chat" size={30} /></span>
      <div>
        <h3>Try a conversation</h3>
        <p>Ask the simulated chatbot a question that matters to you.</p>
      </div>
    </li>
    <li>
      <span class="workflow-icon"><LineIcon name="select" size={30} /></span>
      <div>
        <h3>Pick a moment</h3>
        <p>Choose the exchange you want to discuss.</p>
      </div>
    </li>
    <li>
      <span class="workflow-icon"><LineIcon name="edit" size={30} /></span>
      <div>
        <h3>Share your view</h3>
        <p>Post an issue or weigh in on someone else’s example.</p>
      </div>
    </li>
  </ol>
</section>
<section class="project-purpose" aria-labelledby="purpose-heading">
  <h2 id="purpose-heading">What do we want from AI?</h2>
  <p>
    The Apertus Charter sets out how AI should behave. Real examples help us see
    where people agree, where they differ, and what the articles might miss.
  </p>
  <p class="helper">
    This project is associated with Apertus. Sharing an issue doesn’t
    automatically change the Charter.
  </p>
</section>
<section class="principles" aria-labelledby="principles-heading">
  <div class="section-heading">
    <h2 id="principles-heading">
      Apertus Charter · {data.constitutions.length} articles
    </h2>
  </div>
  <div class="constitution-grid charter-principles">
    {#each data.constitutions as principle (principle.number)}
      <details class="constitution-card charter-principle" use:animatePrinciple>
        <summary>
          <span class="charter-preview">
            <strong
              >{principle.number}. {principle.title ??
                `Article ${principle.number}`}</strong
            >
            <span
              >{principle.preview ??
                (principle.is_sample ? 'Sample reference text' : '')}</span
            >
          </span>
          <span class="charter-toggle" aria-hidden="true"></span>
        </summary>
        {#if principle.is_sample}<span class="sample-label"
            >Sample reference</span
          >{/if}
        <p class="charter-full-text">{principle.text}</p>
      </details>
    {/each}
  </div>
</section>

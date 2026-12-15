<script lang="ts">
  import StarterCollection from '#lib/components/StarterCollection.svelte';
  import LineIcon from '#lib/components/LineIcon.svelte';
  import ConversationArt from '#lib/components/ConversationArt.svelte';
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

<section class="hero">
  <div class="hero-content">
    <h1>Better AI starts<br />with a conversation.</h1>
    <p class="hero-copy">
      Explore real situations. Judge what works. Share what you’d prefer.
    </p>
    <div class="hero-actions">
      {#if !data.signedIn}
        <a class="button" href="/signup">Sign up</a>
      {:else}
        <a class="button" href="/chatbot">Open Chatbot</a>
        <button
          type="button"
          class="button secondary"
          onclick={() => window.dispatchEvent(new Event('tutorial:replay'))}
          >Replay tutorial</button
        >
      {/if}
      <!-- <a class="text-link" href="/issues">Browse issues</a> -->
    </div>
  </div>
  <div class="hero-art"><ConversationArt /></div>
</section>

<section class="project-purpose" aria-labelledby="purpose-heading">
  <h2 id="purpose-heading">What do we want from AI?</h2>
  <p>
    The Apertus Charter describes expectations for AI behavior. Concrete
    examples help us understand what those expectations mean in everyday
    situations.
  </p>
  <p>
    Judge examples, explain your view, or submit your own issue. Your
    contributions can reveal preferences, disagreements, exceptions, and
    concerns beyond the existing articles.
  </p>
  <p class="helper">
    This project is associated with Apertus. Contributions do not automatically
    change the official Charter or train a model, and changes to the Charter are
    not guaranteed.
  </p>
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
        <p>Explore the simulated chatbot.</p>
      </div>
    </li>
    <li>
      <span class="workflow-icon"><LineIcon name="select" size={30} /></span>
      <div>
        <h3>Pick a moment</h3>
        <p>Select a continuous part of your chat to share.</p>
      </div>
    </li>
    <li>
      <span class="workflow-icon"><LineIcon name="edit" size={30} /></span>
      <div>
        <h3>Share your view</h3>
        <p>Explain what you want AI to do, and when.</p>
      </div>
    </li>
  </ol>
  <p class="workflow-note">
    <a href="/signin">Join with a six-digit code</a> sent to your email.
  </p>
</section>

<section class="principles" aria-labelledby="principles-heading">
  <div class="section-heading">
    <h2 id="principles-heading">
      Apertus Charter · {data.constitutions.length} articles
    </h2>
  </div>
  <p class="helper">
    Optional reference. Select an article title to expand its full text.
  </p>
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

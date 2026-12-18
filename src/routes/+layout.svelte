<script lang="ts">
  import '../app.css';
  import '../responsive.css';
  import '../interface.css';
  import Avatar from '#lib/components/Avatar.svelte';
  import Tutorial from '#lib/components/Tutorial.svelte';
  import { onMount } from 'svelte';
  import { navigating, page } from '$app/state';
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { discardIssueFlow } from '#lib/chat-evidence.js';
  // The analytics SvelteKit adapter still subscribes to the removed $app/stores.
  // Keep tracking independent of hydration and avoid sending query strings.
  let analytics: Promise<typeof import('@vercel/analytics')> | undefined;
  afterNavigate(({ to }) => {
    if (!import.meta.env.PROD || !to?.route.id) return;
    const route = to.route.id;
    const path = to.url.pathname;
    analytics ??= import('@vercel/analytics').then((sdk) => {
      sdk.inject(
        {
          mode: 'production',
          disableAutoTrack: true,
          framework: 'sveltekit',
          basePath: import.meta.env.VITE_VERCEL_OBSERVABILITY_BASEPATH,
        },
        import.meta.env.VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG,
      );
      return sdk;
    });
    void analytics
      .then((sdk) => sdk.pageview({ route, path }))
      .catch(() => {
        analytics = undefined;
      });
  });

  let { data, children } = $props();
  let account = $state(false),
    dark = $state(false),
    ready = $state(false);
  let accountButton = $state<HTMLButtonElement>();
  const tabs = [
    {
      href: '/',
      label: 'Home',
      path: 'M3 11a2 2 0 0 1 .74-1.55l7-6a2 2 0 0 1 2.52 0l7 6A2 2 0 0 1 21 11v8a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z',
    },
    {
      href: '/chatbot',
      label: 'Chatbot',
      path: 'M12 3c-5.7 0-10 3.8-10 8.5a8 8 0 0 0 2.3 5.4L3 21l5.2-1.6q1.7.6 3.8.6c5.7 0 10-3.8 10-8.5S17.7 3 12 3ZM8 11.5h.1m3.9 0h.1m3.9 0h.1',
    },
    {
      href: '/issues',
      label: 'All Issues',
      path: 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 5h8m-8 4h8m-8 4h5',
    },
  ];
  afterNavigate(() => (account = false));
  beforeNavigate(({ to }) => {
    if (!to || !['/chatbot', '/submit'].includes(to.url.pathname))
      discardIssueFlow();
  });
  onMount(() => {
    ready = true;
    dark = document.documentElement.dataset.theme === 'dark';
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const update = () => {
      if (!localStorage.getItem('theme')) {
        dark = mq.matches;
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      }
    };
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  });
  function theme() {
    dark = !dark;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }
  function close() {
    account = false;
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    if (
      account &&
      event.target instanceof Element &&
      !event.target.closest('#account-menu,.account-button')
    )
      close();
  }}
  onfocusin={(event) => {
    if (
      account &&
      event.target instanceof Element &&
      !event.target.closest('#account-menu,.account-button')
    )
      close();
  }}
  onpagehide={discardIssueFlow}
  onkeydown={(e) => {
    if (e.key === 'Escape' && account) {
      close();
      accountButton?.focus();
    }
  }}
/>
<a class="skip" href="#main">Skip to content</a>
<header>
  <div class="header-inner">
    <a class="brand" href="/" onclick={close}
      >Swiss AI<span class="swiss-cross" aria-hidden="true"></span></a
    >
    <div class="header-actions">
      <button
        class="theme-button"
        disabled={!ready}
        onclick={theme}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          {#if dark}
            <circle cx="12" cy="12" r="4" />
            <path
              d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
            />
          {:else}
            <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1a9 9 0 1 0 10.2 10.2Z" />
          {/if}
        </svg>
      </button>
      {#if data.signedIn}
        <button
          bind:this={accountButton}
          class="account-button"
          disabled={!ready}
          aria-expanded={account}
          aria-controls="account-menu"
          onclick={() => (account = !account)}
          ><Avatar src={data.profile?.avatar_url} size={32} /><span
            class="account-name">Account</span
          ><svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"><path d="m4 6 4 4 4-4" /></svg
          ></button
        >
      {:else}<a
          class="account-button"
          href={page.url.pathname.startsWith('/signin')
            ? page.url.pathname + page.url.search
            : '/signin?next=' +
              encodeURIComponent(page.url.pathname + page.url.search)}
          >Sign in</a
        >{/if}
    </div>
    {#if account && data.signedIn}<div
        id="account-menu"
        class="account-popover"
      >
        <div class="account-identity">
          <Avatar src={data.profile?.avatar_url} size={44} />
          <div>
            <strong
              >{[data.profile?.first_name, data.profile?.last_name]
                .filter(Boolean)
                .join(' ') || 'Name not set'}</strong
            ><span>{data.accountEmail}</span>
          </div>
        </div>
        <a href="/settings" onclick={close}>Settings</a>
        <a href="/my-issues" onclick={close}>My Issues</a>
        <form action="/signout" method="POST"><button>Sign Out</button></form>
      </div>{/if}
  </div>
</header>
{#if navigating.to}<div
    class="loading-bar"
    role="status"
    aria-label="Loading page"
  ></div>{/if}
<main id="main" tabindex="-1">{@render children()}</main>
<nav class="bottom-tabs" aria-label="Main navigation">
  <div class="bottom-tabs-inner">
    {#each tabs as tab}
      {@const active =
        tab.href === '/'
          ? page.url.pathname === '/'
          : tab.href === '/chatbot'
            ? page.url.pathname === '/chatbot' ||
              page.url.pathname === '/submit'
            : page.url.pathname.startsWith('/issues')}
      <a
        href={tab.href}
        data-tour={tab.href === '/chatbot'
          ? 'chat-tab'
          : tab.href === '/issues'
            ? 'issues-tab'
            : undefined}
        data-sveltekit-preload-data={tab.href === '/issues'
          ? 'false'
          : undefined}
        aria-current={active ? 'page' : undefined}
        onclick={close}
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.85"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"><path d={tab.path} /></svg
        >
        <span>{tab.label}</span>
      </a>
    {/each}
  </div>
</nav>

<Tutorial account={data.tutorialAccount} autoStart={data.startTutorial} />

<script lang="ts">
  import CaseDiscussion from '#lib/components/CaseDiscussion.svelte';
  import { page } from '$app/state';
  import type { IssuePrototype } from '#lib/issue-prototypes.js';
  import type { CaseSummary } from '#lib/types.js';
  let {
    item,
    prototype,
    mode,
    isAdmin,
  }: {
    item: CaseSummary;
    prototype: IssuePrototype;
    mode: 'vote' | 'personal' | 'public';
    isAdmin: boolean;
  } = $props();
</script>

<CaseDiscussion
  caseId={item.id}
  initial={item.discussion ?? null}
  signedIn={!!page.data.signedIn}
  {isAdmin}
  {prototype}
  {mode}
/>

<script lang="ts">
  import CaseDiscussion from '#lib/components/CaseDiscussion.svelte';
  import { page } from '$app/state';
  import type { CaseSummary } from '#lib/types.js';
  let {
    item,
    variant,
    isAdmin,
  }: { item: CaseSummary; variant: 2 | 3 | 6 | 7 | 8; isAdmin: boolean } =
    $props();
</script>

<CaseDiscussion
  caseId={item.id}
  initial={item.discussion ?? null}
  signedIn={!!page.data.signedIn}
  {isAdmin}
  {variant}
/>

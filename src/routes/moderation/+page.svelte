<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation';
  import ModerateContribution from '#lib/components/ModerateContribution.svelte';
  import DeleteIssue from '#lib/components/DeleteIssue.svelte';
  let { data } = $props();
  let notice = $state('');
  function filter(event: Event) {
    const form = event.currentTarget as HTMLFormElement;
    void goto('/moderation?' + new URLSearchParams(new FormData(form) as any));
  }
</script>

<svelte:head><title>Moderation · Swiss AI</title></svelte:head>
<a href="/issues" class="back-link">All Issues</a>
<h1>Moderation</h1>
<p>Admin only. Internal reasons stay private.</p>
<form class="filter-bar" onchange={filter}>
  <label
    >Contributions<select name="kind" value={data.kind}
      ><option value="issue">Issues</option><option value="comment"
        >Comments</option
      ></select
    ></label
  ><label
    >Visibility<select
      name="visibility"
      value={data.hidden ? 'hidden' : 'visible'}
      ><option value="hidden">Hidden</option><option value="visible"
        >Visible</option
      ></select
    ></label
  >
</form>
{#if notice}<p role="status" class="notice success">{notice}</p>{/if}
{#each data.items as item (item.id)}<article class="moderation-row">
    <span class="pill">{item.status === 'hidden' ? 'Hidden' : 'Visible'}</span>
    <p class="citizen-text">{item.body}</p>
    <a href={'/issues/' + item.issue_id}>View issue</a>
    <div class="owner-actions">
      <ModerateContribution
        id={item.id}
        kind={data.kind}
        hidden={item.status === 'hidden'}
        excerpt={item.body}
        onSaved={async () => {
          notice = 'Visibility updated.';
          await invalidateAll();
        }}
      />{#if data.kind === 'issue'}<DeleteIssue
          id={item.id}
          description={item.body}
          onDeleted={async () => {
            notice = 'Issue permanently deleted.';
            await invalidateAll();
          }}
        />{/if}
    </div>
    {#each item.audit as audit}<p class="helper">
        {audit.action} · {new Date(audit.created_at).toLocaleString(
          'en',
        )}{audit.reason ? ' · ' + audit.reason : ''}
      </p>{/each}
  </article>{:else}<p class="empty-state">
    No {data.hidden ? 'hidden' : 'visible'}
    {data.kind === 'issue' ? 'issues' : 'comments'}.
  </p>{/each}
<div class="load-more">
  {#if data.offset > 0}<a
      class="button secondary"
      href={`?kind=${data.kind}&visibility=${data.hidden ? 'hidden' : 'visible'}&offset=${Math.max(0, data.offset - 20)}`}
      >Previous</a
    >{/if}{#if data.has_more}<a
      class="button secondary"
      href={`?kind=${data.kind}&visibility=${data.hidden ? 'hidden' : 'visible'}&offset=${data.offset + 20}`}
      >Next</a
    >{/if}
</div>

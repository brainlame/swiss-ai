<script lang="ts">
  import ModerateContribution from '#lib/components/ModerateContribution.svelte';
  import CommentAlignment from '#lib/components/CommentAlignment.svelte';
  import Avatar from '#lib/components/Avatar.svelte';
  import type { Comment } from '#lib/discussion.js';
  import { relativeTime } from '#lib/discussion.js';
  let {
    comment,
    now,
    signedIn,
    onreply,
    ondelete,
    disabled = false,
    isAdmin = false,
    onmoderated = async () => {},
  }: {
    comment: Comment;
    now: number;
    signedIn: boolean;
    onreply: () => void;
    ondelete: () => void;
    disabled?: boolean;
    isAdmin?: boolean;
    onmoderated?: () => Promise<void>;
  } = $props();
</script>

<article class="discussion-comment" aria-label={comment.author + ' comment'}>
  <div class="comment-heading">
    <span class="profile-identity"
      ><Avatar src={comment.avatar_url} /><strong>{comment.author}</strong
      ></span
    ><time
      datetime={comment.created_at}
      title={new Date(comment.created_at).toLocaleString('en')}
      >{relativeTime(comment.created_at, now)}</time
    >
    {#if comment.author_vote !== null && comment.author_vote !== undefined}<CommentAlignment
        vote={comment.author_vote}
      />{/if}
  </div>
  {#if comment.label && !comment.is_hidden}<span
      class="comment-label"
      class:good={comment.label === 'wanted'}
      >{comment.label === 'wanted'
        ? 'Wanted behavior'
        : comment.label === 'unwanted'
          ? 'Unwanted behavior'
          : 'Mixed / depends'}</span
    >{/if}
  <p class="comment-body" class:muted={comment.is_deleted}>
    {comment.is_hidden
      ? 'Comment hidden by moderation'
      : comment.is_deleted
        ? 'This comment was deleted.'
        : comment.body}
  </p>
  <div class="comment-actions">
    {#if isAdmin && !comment.is_deleted}<ModerateContribution
        id={comment.id}
        kind="comment"
        hidden={comment.is_hidden}
        excerpt={comment.body}
        onSaved={onmoderated}
      />{/if}
    <button
      type="button"
      class="comment-action"
      onclick={onreply}
      disabled={disabled || comment.is_hidden}>Reply</button
    >
    {#if signedIn && comment.can_delete && !comment.is_deleted}<button
        type="button"
        class="comment-action muted"
        onclick={ondelete}
        {disabled}>Delete</button
      >{/if}
  </div>
</article>

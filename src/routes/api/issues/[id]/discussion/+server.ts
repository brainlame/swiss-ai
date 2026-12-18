import {
  cardFor,
  discussionVariant,
  parsePrototype,
} from '#lib/issue-prototypes.js';
import { writeFailure } from '#lib/server/write-errors.js';
import { avatarUrls } from '#lib/server/profiles.js';
import { error, json } from '@sveltejs/kit';
import { UUID } from '#lib/validation.js';
import {
  isDiscussionSide,
  validateComment,
  validateVote,
} from '#lib/discussion.js';
import { cardVoteTotals, discussions } from '#lib/server/discussion.js';
const checkedId = (id: string) => {
  if (!UUID.test(id)) error(404, 'Issue not found.');
};
export const GET = async ({ params, url, locals }) => {
  checkedId(params.id);
  const publicPrototype = parsePrototype(url.searchParams.get('prototype'));
  const variant = publicPrototype
    ? discussionVariant(cardFor(publicPrototype))
    : null;
  const prototype = variant ? String(variant) : null;
  if (prototype) {
    if (url.searchParams.get('view') === 'comments') {
      const parent = url.searchParams.get('parent'),
        time = url.searchParams.get('time'),
        cursor = url.searchParams.get('cursor');
      if (
        (parent && !UUID.test(parent)) ||
        !!time !== !!cursor ||
        (cursor && !UUID.test(cursor)) ||
        (time && Number.isNaN(Date.parse(time)))
      )
        error(400, 'Invalid comment page.');
      if (prototype !== '2') {
        if (parent)
          error(400, 'Replies are not shown in personal comment previews.');
        const result = await locals.supabase.rpc('prototype_my_comments', {
          p_case: params.id,
          p_time: time,
          p_id: cursor,
        });
        if (result.error)
          error(
            result.error.code === 'P0002' ? 404 : 503,
            'Your comments could not load. Retry.',
          );
        return json(await avatarUrls(locals.supabase, result.data));
      }
      const result = await locals.supabase.rpc('prototype_comments', {
        p_case: params.id,
        p_parent: parent,
        p_time: time,
        p_id: cursor,
      });
      if (result.error)
        error(
          result.error.code === 'P0002' ? 404 : 503,
          'Comments could not load. Please retry.',
        );
      return json(await avatarUrls(locals.supabase, result.data));
    }
    const result = await locals.supabase.rpc('prototype_discussions', {
      p_cases: [params.id],
      p_variant: Number(prototype),
    });
    if (result.error) error(503, 'Participation could not load. Please retry.');
    if (!result.data?.[0]) error(404, 'Issue unavailable.');
    const [summary] = await cardVoteTotals(
      locals.supabase,
      result.data,
      variant!,
    );
    return json(await avatarUrls(locals.supabase, summary));
  }
  if (url.searchParams.get('view') !== 'comments') {
    const data = await discussions(locals.supabase, [params.id]);
    if (!data) error(503, 'Voting and comments are unavailable. Please retry.');
    if (!data[0]) error(404, 'Issue not found.');
    return json(data[0]);
  }
  const stance = url.searchParams.get('stance') ?? 'general';
  if (!isDiscussionSide(stance)) error(400, 'Invalid discussion side.');
  const parent = url.searchParams.get('parent'),
    time = url.searchParams.get('time'),
    cursor = url.searchParams.get('cursor');
  if (
    (parent !== null && !UUID.test(parent)) ||
    !!time !== !!cursor ||
    (cursor && !UUID.test(cursor)) ||
    (time && Number.isNaN(Date.parse(time)))
  )
    error(400, 'Invalid comment page.');
  const summary = await discussions(locals.supabase, [params.id]);
  if (!summary) error(503, 'Discussion is unavailable. Please retry.');
  if (!summary[0]) error(404, 'Issue not found.');
  const { data, error: e } = await locals.supabase.rpc('discussion_comments', {
    p_case: params.id,
    p_parent: parent,
    p_time: time,
    p_id: cursor,
    p_stance: stance,
  });
  if (e)
    error(
      e.code === 'P0002' ? 404 : 503,
      'Comments could not be loaded. Please retry.',
    );
  return json(await avatarUrls(locals.supabase, data));
};
export const POST = async ({ params, url, locals, request }) => {
  checkedId(params.id);
  if (!locals.user) error(401, 'Sign in to vote or join the discussion.');
  if (request.headers.get('origin') !== url.origin)
    error(403, 'Invalid request origin.');
  if (Number(request.headers.get('content-length')) > 16384)
    error(413, 'This comment is too long.');
  const reader = request.body?.getReader();
  if (!reader) error(400, 'Missing discussion request.');
  const decoder = new TextDecoder();
  let size = 0,
    text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 16384) {
      await reader.cancel();
      error(413, 'This comment is too long.');
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    error(400, 'Invalid discussion request.');
  }
  if (!body || typeof body !== 'object')
    error(400, 'Invalid discussion request.');
  let rpc: string, args: Record<string, unknown>;
  if (body.action === 'vote') {
    try {
      validateVote(body.value);
    } catch (e) {
      error(400, (e as Error).message);
    }
    rpc = 'vote_case';
    args = { p_case: params.id, p_value: body.value };
  } else if (body.action === 'comment') {
    if (body.stance !== undefined && !isDiscussionSide(body.stance))
      error(400, 'Invalid discussion side.');
    try {
      validateComment(body.body);
    } catch (e) {
      error(400, (e as Error).message);
    }
    if (
      typeof body.id !== 'string' ||
      !UUID.test(body.id) ||
      (body.parent !== null &&
        (typeof body.parent !== 'string' || !UUID.test(body.parent)))
    )
      error(400, 'Invalid comment or thread.');
    if (body.label !== undefined && body.label !== null)
      error(
        400,
        'Comment alignment follows your vote. Choose Wanted behavior or Unwanted behavior above.',
      );
    rpc = 'post_labeled_comment';
    args = {
      p_case: params.id,
      p_id: body.id,
      p_body: body.body,
      p_parent: body.parent,
      p_label: null,
    };
  } else if (body.action === 'delete') {
    if (typeof body.id !== 'string' || !UUID.test(body.id))
      error(400, 'Invalid comment.');
    rpc = 'delete_case_comment';
    args = { p_case: params.id, p_id: body.id };
  } else error(400, 'Invalid discussion action.');
  const { data, error: e } = await locals.supabase.rpc(rpc, args);
  if (
    e &&
    ['42883', '42P01', '42703', 'PGRST202', 'PGRST204'].includes(e.code)
  ) {
    const failure = writeFailure(e, 'comment');
    error(failure.status, failure.message);
  }
  if (e)
    error(
      e.code === '42501' ? 403 : e.code === 'P0002' ? 404 : 400,
      e.code === '42501'
        ? body.action === 'delete'
          ? 'You can only delete your own comments.'
          : 'Your session could not be verified. Sign in again and retry.'
        : e.code === 'P0002'
          ? 'This issue or thread is no longer available.'
          : 'Could not save your change. Your text is preserved; please retry.',
    );
  // Return the saved public message so a new reply is visible immediately,
  // even when older replies still have unloaded pages. No account fields.
  if (body.action === 'comment' && typeof data === 'string') {
    const { data: comment } = await locals.supabase.rpc('get_comment', {
      p_id: data,
    });
    return json({
      saved: true,
      id: data,
      comment: comment ? await avatarUrls(locals.supabase, comment) : null,
    });
  }
  return json({ saved: true, id: data });
};

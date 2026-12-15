import { writeFailure } from '#lib/server/write-errors.js';
import { error, fail } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/admin.js';
import { UUID } from '#lib/validation.js';
export const load = async (event) => {
  await requireAdmin(event);
  const result = await event.locals.supabase.rpc('admin_starter_collection');
  if (result.error) error(503, 'Collection could not be loaded.');
  return {
    collection: result.data as {
      revision: string;
      items: { id: string; title: string; summary: string; status: string }[];
    },
  };
};
export const actions = {
  lookup: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    const value = String(form.get('issue') ?? '').trim();
    const id = value.match(/(?:^|\/issues\/)([0-9a-f-]{36})\/?$/i)?.[1];
    if (!id || !UUID.test(id))
      return fail(400, { message: 'Paste an issue URL or ID.' });
    const result = await event.locals.supabase
      .from('cases')
      .select('id,description')
      .eq('id', id)
      .eq('status', 'published')
      .maybeSingle();
    if (result.error || !result.data)
      return fail(404, { message: 'Choose an existing published issue.' });
    return {
      candidate: {
        id: result.data.id,
        title: result.data.description.slice(0, 90),
        summary: '',
      },
    };
  },
  save: async (event) => {
    await requireAdmin(event);
    const form = await event.request.formData();
    let entries;
    try {
      entries = JSON.parse(String(form.get('entries')));
    } catch {
      return fail(400, { message: 'Invalid collection.' });
    }
    const result = await event.locals.supabase.rpc('save_starter_collection', {
      p_revision: form.get('revision'),
      p_entries: entries,
    });
    if (result.error) {
      const failure = writeFailure(result.error, 'collection');
      return fail(failure.status, { message: failure.message });
    }
    return { saved: true };
  },
};

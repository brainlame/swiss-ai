import { constitutions } from '#lib/server/data.js';
import { isAdmin } from '#lib/server/admin.js';
import { starterCollection } from '#lib/server/starters.js';
export const load = async ({ locals }) => ({
  constitutions: await constitutions(locals.supabase),
  starters: await starterCollection(locals.supabase),
  isAdmin: !!locals.user && (await isAdmin(locals.supabase)),
});

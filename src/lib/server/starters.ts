import { error } from '@sveltejs/kit';
import type { SupabaseClient } from '@supabase/supabase-js';
export async function starterCollection(db: SupabaseClient) {
  const result = await db.rpc('starter_collection');
  if (result.error)
    error(503, 'Starter examples could not be loaded. Please retry.');
  return result.data as {
    revision: string;
    items: { id: string; title: string; summary: string; position: number }[];
  };
}

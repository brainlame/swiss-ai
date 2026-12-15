import type { SupabaseClient, User } from '@supabase/supabase-js';
declare global {
  namespace App {
    interface PageState {
      issueReturn?: string;
    }
    interface Locals {
      supabase: SupabaseClient;
      user: User | null;
    }
  }
}
export {};

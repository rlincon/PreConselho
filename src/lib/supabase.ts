import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://posbzaowxnztzwnnnprm.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_HDVSJioj32YUiB4z-96S5A_suTGswIf';

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    !SUPABASE_URL.includes('SEU-PROJETO') &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

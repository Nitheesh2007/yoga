import { createClient } from '@supabase/supabase-js';

const DEFAULT_URL = 'https://fhhkuhlrfajkynymvley.supabase.co';
const DEFAULT_KEY = 'sb_publishable_LjclkqRV8mro0GD8EABWbw_Gz3mvoWa';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

const url = rawUrl && !rawUrl.includes('YOUR_PROJECT') ? rawUrl : DEFAULT_URL;
const key = rawKey && !rawKey.includes('YOUR_ANON_KEY') ? rawKey : DEFAULT_KEY;

export const configured = Boolean(url && key);
export const supabase = createClient(url, key);

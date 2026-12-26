import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedAdmin: SupabaseClient | null = null;

function readEnvTrimmed(key: string): string {
  return (process.env[key] ?? '').trim();
}

export function getSupabaseMissingEnv(): string[] {
  const missing: string[] = [];
  const url = readEnvTrimmed('SUPABASE_URL') || readEnvTrimmed('VITE_SUPABASE_URL');
  const serviceKey = readEnvTrimmed('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = readEnvTrimmed('SUPABASE_ANON_KEY') || readEnvTrimmed('VITE_SUPABASE_ANON_KEY');
  if (!url || !/^https?:\/\//i.test(url) || url.includes('YOUR_PROJECT_ID')) {
    missing.push('SUPABASE_URL');
  }
  if (!serviceKey) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY');
  }
  if (!readEnvTrimmed('VITE_SUPABASE_URL')) {
    missing.push('VITE_SUPABASE_URL');
  }
  if (!anonKey) {
    missing.push('VITE_SUPABASE_ANON_KEY');
  }
  return Array.from(new Set(missing));
}

export function isSupabaseAdminConfigured(): boolean {
  const url = readEnvTrimmed('SUPABASE_URL') || readEnvTrimmed('VITE_SUPABASE_URL');
  const serviceKey = readEnvTrimmed('SUPABASE_SERVICE_ROLE_KEY');
  return Boolean(
    url &&
      serviceKey &&
      /^https?:\/\//i.test(url) &&
      !url.includes('YOUR_PROJECT_ID'),
  );
}

export function isSupabaseClientConfigured(): boolean {
  const url = readEnvTrimmed('VITE_SUPABASE_URL');
  const anonKey = readEnvTrimmed('VITE_SUPABASE_ANON_KEY');
  return Boolean(
    url &&
      anonKey &&
      /^https?:\/\//i.test(url) &&
      !url.includes('YOUR_PROJECT_ID'),
  );
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseAdminConfigured()) {
    return null;
  }
  if (!cachedAdmin) {
    const url = readEnvTrimmed('SUPABASE_URL') || readEnvTrimmed('VITE_SUPABASE_URL');
    const serviceKey = readEnvTrimmed('SUPABASE_SERVICE_ROLE_KEY');
    cachedAdmin = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedAdmin;
}

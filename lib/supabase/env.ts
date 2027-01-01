function trimEnv(value: string | undefined): string | undefined {
  return value?.trim() || undefined;
}

function isServerRuntime(): boolean {
  return typeof window === 'undefined' && typeof process !== 'undefined';
}

export function getSupabaseUrl(): string | undefined {
  return (
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_URL) ??
    (isServerRuntime() ? trimEnv(process.env.SUPABASE_URL) : undefined)
  );
}

export function getSupabasePublishableKey(): string | undefined {
  return (
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ??
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ??
    (isServerRuntime() ? trimEnv(process.env.SUPABASE_PUBLISHABLE_KEY) : undefined)
  );
}

export function getSupabaseSecretKey(): string | undefined {
  return isServerRuntime()
    ? (trimEnv(process.env.SUPABASE_SECRET_KEY) ??
        trimEnv(process.env.SUPABASE_SERVICE_ROLE_KEY))
    : undefined;
}

export function getSupabaseStorageBucket(): string | undefined {
  return (
    (isServerRuntime() ? trimEnv(process.env.SUPABASE_STORAGE_BUCKET) : undefined) ??
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET)
  );
}

export function getPublicSupabaseStorageBucket(): string {
  return (
    trimEnv(process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET) ??
    (isServerRuntime() ? trimEnv(process.env.SUPABASE_STORAGE_BUCKET) : undefined) ??
    'nihonlingo'
  );
}

export function hasSupabaseEnvVars(): boolean {
  return Boolean(getSupabaseUrl() && getSupabasePublishableKey());
}

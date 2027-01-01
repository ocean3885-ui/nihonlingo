import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModules } from './helpers/load-module.mjs';

const ENV_KEYS = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_STORAGE_BUCKET',
  'NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET',
];

function withEnv(overrides, fn) {
  const saved = new Map();
  for (const key of ENV_KEYS) {
    saved.set(key, process.env[key]);
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) {
      process.env[key] = value;
    }
  }
  try {
    return fn();
  } finally {
    for (const key of ENV_KEYS) {
      const value = saved.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function withBrowserWindow(fn) {
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const prevWindow = globalThis.window;
  globalThis.window = {};
  try {
    return fn();
  } finally {
    if (hadWindow) globalThis.window = prevWindow;
    else delete globalThis.window;
  }
}

const envHelpers = loadModules()('lib/supabase/env.ts');

test('reads non-prefixed Supabase env names on the server', () => {
  withEnv(
    {
      SUPABASE_URL: '  https://example.supabase.co  ',
      SUPABASE_PUBLISHABLE_KEY: '  sb_publishable_123  ',
      SUPABASE_SECRET_KEY: '  sb_secret_456  ',
      SUPABASE_STORAGE_BUCKET: '  nihonlingo  ',
    },
    () => {
      assert.equal(envHelpers.getSupabaseUrl(), 'https://example.supabase.co');
      assert.equal(envHelpers.getSupabasePublishableKey(), 'sb_publishable_123');
      assert.equal(envHelpers.getSupabaseSecretKey(), 'sb_secret_456');
      assert.equal(envHelpers.getSupabaseStorageBucket(), 'nihonlingo');
      assert.equal(envHelpers.getPublicSupabaseStorageBucket(), 'nihonlingo');
      assert.equal(envHelpers.hasSupabaseEnvVars(), true);
    },
  );
});

test('prefers NEXT_PUBLIC_ values and falls back to legacy key names', () => {
  withEnv(
    {
      NEXT_PUBLIC_SUPABASE_URL: 'https://public.supabase.co',
      SUPABASE_URL: 'https://server.supabase.co',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_public',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'legacy_anon',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_server',
      SUPABASE_SECRET_KEY: 'sb_secret_new',
      SUPABASE_SERVICE_ROLE_KEY: 'legacy_service_role',
      NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET: 'public-bucket',
      SUPABASE_STORAGE_BUCKET: 'server-bucket',
    },
    () => {
      assert.equal(envHelpers.getSupabaseUrl(), 'https://public.supabase.co');
      assert.equal(envHelpers.getSupabasePublishableKey(), 'sb_publishable_public');
      assert.equal(envHelpers.getSupabaseSecretKey(), 'sb_secret_new');
      assert.equal(envHelpers.getSupabaseStorageBucket(), 'server-bucket');
      assert.equal(envHelpers.getPublicSupabaseStorageBucket(), 'public-bucket');
    },
  );

  withEnv(
    {
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'legacy_anon',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_server',
      SUPABASE_SERVICE_ROLE_KEY: 'legacy_service_role',
    },
    () => {
      assert.equal(envHelpers.getSupabasePublishableKey(), 'legacy_anon');
      assert.equal(envHelpers.getSupabaseSecretKey(), 'legacy_service_role');
      assert.equal(envHelpers.getPublicSupabaseStorageBucket(), 'nihonlingo');
      assert.equal(envHelpers.hasSupabaseEnvVars(), false);
    },
  );
});

test('does not expose secret or non-prefixed server vars in browser runtime', () => {
  withEnv(
    {
      SUPABASE_URL: 'https://server-only.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_server_only',
      SUPABASE_SECRET_KEY: 'sb_secret_do_not_expose',
      SUPABASE_SERVICE_ROLE_KEY: 'legacy_service_role',
      SUPABASE_STORAGE_BUCKET: 'server-bucket',
    },
    () => {
      withBrowserWindow(() => {
        assert.equal(envHelpers.getSupabaseUrl(), undefined);
        assert.equal(envHelpers.getSupabasePublishableKey(), undefined);
        assert.equal(envHelpers.getSupabaseSecretKey(), undefined);
        assert.equal(envHelpers.getSupabaseStorageBucket(), undefined);
        assert.equal(envHelpers.getPublicSupabaseStorageBucket(), 'nihonlingo');
        assert.equal(envHelpers.hasSupabaseEnvVars(), false);
      });
    },
  );

  withEnv(
    {
      NEXT_PUBLIC_SUPABASE_URL: 'https://public.supabase.co',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_public',
      NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET: 'public-bucket',
      SUPABASE_SECRET_KEY: 'sb_secret_do_not_expose',
    },
    () => {
      withBrowserWindow(() => {
        assert.equal(envHelpers.getSupabaseUrl(), 'https://public.supabase.co');
        assert.equal(envHelpers.getSupabasePublishableKey(), 'sb_publishable_public');
        assert.equal(envHelpers.getSupabaseSecretKey(), undefined);
        assert.equal(envHelpers.getSupabaseStorageBucket(), 'public-bucket');
        assert.equal(envHelpers.getPublicSupabaseStorageBucket(), 'public-bucket');
        assert.equal(envHelpers.hasSupabaseEnvVars(), true);
      });
    },
  );
});

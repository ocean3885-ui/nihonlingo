import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const EXPECTED_TABLES = [
  'admin_drafts',
  'auth_users',
  'blog_categories',
  'blog_content_plans',
  'blog_post_tags',
  'blog_posts',
  'blog_tags',
  'board_posts',
  'bundle',
  'bundle_category',
  'bundle_generation_drafts',
  'bundle_generation_prompts',
  'bundle_items',
  'bundle_type',
  'bundle_words',
  'distractor_generation_batches',
  'distractor_generation_items',
  'languages',
  'paddle_checkout_attempts',
  'paddle_webhook_events',
  'sentences',
  'user_bundle_interactions',
  'user_bundle_item_interactions',
  'user_learning_daily_activity',
  'user_learning_preferences',
  'user_learning_stats',
  'user_profiles',
  'user_review_attempts',
  'user_review_sessions',
  'user_sentence_interactions',
  'user_subscriptions',
  'user_word_interactions',
  'word_sentence_map',
  'words',
  'words_distractor',
];

const REMOVED_LEGACY_TABLES = [
  'videos',
  'video_channels',
  'edu_video_channels',
  'transcripts',
  'translations',
  'user_notes',
  'lang_categories',
  'user_categories',
  'edu_video_categories',
  'user_category_videos',
  'edu_videos',
  'video_learning_progress',
  'edu_video_progress',
  'script_progress',
  'script_progress_attempts',
  'video_progress',
  'lang_audio_content',
  'lang_audio_memos',
  'verb_conjugations',
];

const EXPECTED_FUNCTIONS = [
  'commit_review_attempt',
  'discard_distractor_generation_batch',
  'get_words_without_distractors',
  'increment_user_learning_daily_activity',
  'increment_user_learning_stats',
  'publish_distractor_generation_batch',
  'publish_distractor_generation_items',
  'record_review_session',
];

test('all migrations create expected tables, Japanese columns, RLS, RPC functions, and seeds cleanly', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE service_role;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE IF NOT EXISTS auth.users(id uuid PRIMARY KEY);
      CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT current_user::text $$;
    `);
    const migrationsDir = new URL('../supabase/migrations/', import.meta.url);
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((name) => name.endsWith('.sql'))
      .sort();
    for (const file of migrationFiles) {
      await db.exec(fs.readFileSync(new URL(file, migrationsDir), 'utf8'));
    }

    const tableRows = (
      await db.query(`
        SELECT c.relname AS name, c.relrowsecurity AS rls_enabled
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
        ORDER BY c.relname
      `)
    ).rows;

    const tableNames = tableRows.map((row) => row.name);
    assert.deepEqual(tableNames, EXPECTED_TABLES);

    for (const legacy of REMOVED_LEGACY_TABLES) {
      assert.equal(tableNames.includes(legacy), false, `legacy table ${legacy} should be absent`);
    }

    for (const row of tableRows) {
      assert.equal(row.rls_enabled, true, `table ${row.name} must have RLS enabled`);
    }

    const fnRows = (
      await db.query(`
        SELECT DISTINCT p.proname AS name
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
        ORDER BY p.proname
      `)
    ).rows.map((row) => row.name);

    for (const fn of EXPECTED_FUNCTIONS) {
      assert.ok(fnRows.includes(fn), `expected RPC function ${fn} to exist`);
    }

    const bundleTypes = (
      await db.query('SELECT code FROM public.bundle_type ORDER BY code')
    ).rows.map((row) => row.code);
    assert.deepEqual(bundleTypes, ['conversation', 'sentence_focus', 'word_focus']);

    const languages = (
      await db.query('SELECT code FROM public.languages ORDER BY code')
    ).rows.map((row) => row.code);
    assert.deepEqual(languages, ['ja']);

    const wordCols = (
      await db.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'words'
      `)
    ).rows.map((row) => row.column_name);
    for (const col of ['reading', 'romaji', 'jlpt_level', 'kanji_info']) {
      assert.ok(wordCols.includes(col), `words table must include ${col}`);
    }

    const sentenceCols = (
      await db.query(`
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'sentences'
      `)
    ).rows.map((row) => row.column_name);
    for (const col of ['ruby_tokens', 'reading', 'romaji', 'scramble_chunks']) {
      assert.ok(sentenceCols.includes(col), `sentences table must include ${col}`);
    }

    await db.exec(`
      INSERT INTO public.words (word, lang_code, reading, romaji, jlpt_level)
      VALUES ('食べる', 'ja', 'たべる', 'taberu', 'N5');
    `);
    await assert.rejects(
      db.exec(`
        INSERT INTO public.words (word, lang_code, jlpt_level)
        VALUES ('invalid', 'ja', 'A1');
      `),
      /words_jlpt_level_check/,
    );
  } finally {
    await db.close();
  }
});

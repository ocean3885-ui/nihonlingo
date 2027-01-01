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

test('words_distractor links bidirectionally to unique words with safety guards', async () => {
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

    // Confirm FK constraint names match PostgREST embed hints
    const fkNames = (
      await db.query(`
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'public.words_distractor'::regclass AND contype = 'f'
        ORDER BY conname
      `)
    ).rows.map((row) => row.conname);
    assert.deepEqual(fkNames, [
      'words_distractor_distractor_word_id_fkey',
      'words_distractor_word_id_fkey',
    ]);

    // Seed base Japanese words
    const eatId = (await db.query(`INSERT INTO public.words (word, lang_code, reading) VALUES ('食べる', 'ja', 'たべる') RETURNING id`)).rows[0].id;
    const drinkId = (await db.query(`INSERT INTO public.words (word, lang_code, reading) VALUES ('飲む', 'ja', 'のむ') RETURNING id`)).rows[0].id;

    // 1. Forward auto-link on distractor insert
    const forwardRow = (await db.query(
      `INSERT INTO public.words_distractor (word_id, distractor, meaning_ko, meaning_en) VALUES ($1, ' 飲む ', '마시다', 'to drink') RETURNING id, distractor_word_id`,
      [eatId],
    )).rows[0];
    assert.equal(Number(forwardRow.distractor_word_id), Number(drinkId));

    // 2. Self-link prevention
    const selfRow = (await db.query(
      `INSERT INTO public.words_distractor (word_id, distractor, meaning_ko, meaning_en) VALUES ($1, '食べる', '먹다', 'to eat') RETURNING distractor_word_id`,
      [eatId],
    )).rows[0];
    assert.equal(selfRow.distractor_word_id, null);

    // 3. Unmatched distractor stays NULL, then reverse auto-links when matching word is inserted
    const reverseRow = (await db.query(
      `INSERT INTO public.words_distractor (word_id, distractor, meaning_ko, meaning_en) VALUES ($1, '走る', '달리다', 'to run') RETURNING id, distractor_word_id`,
      [eatId],
    )).rows[0];
    assert.equal(reverseRow.distractor_word_id, null);

    // 4. lang_code isolation: inserting same text in 'en' must NOT link to 'ja' distractor
    await db.query(`INSERT INTO public.words (word, lang_code) VALUES ('走る', 'en')`);
    let checked = (await db.query(`SELECT distractor_word_id FROM public.words_distractor WHERE id = $1`, [reverseRow.id])).rows[0];
    assert.equal(checked.distractor_word_id, null);

    // Now insert matching 'ja' word -> reverse link fires!
    const runId = (await db.query(`INSERT INTO public.words (word, lang_code, reading) VALUES ('走る', 'ja', 'はしる') RETURNING id`)).rows[0].id;
    checked = (await db.query(`SELECT distractor_word_id FROM public.words_distractor WHERE id = $1`, [reverseRow.id])).rows[0];
    assert.equal(Number(checked.distractor_word_id), Number(runId));

    // 5. Homograph guard: inserting a second '走る' in 'ja' clears ambiguous link
    await db.query(`INSERT INTO public.words (word, lang_code, reading) VALUES ('走る', 'ja', 'わしる')`);
    checked = (await db.query(`SELECT distractor_word_id FROM public.words_distractor WHERE id = $1`, [reverseRow.id])).rows[0];
    assert.equal(checked.distractor_word_id, null);

    const homographRow = (await db.query(
      `INSERT INTO public.words_distractor (word_id, distractor, meaning_ko, meaning_en) VALUES ($1, '走る', '달리다', 'to run') RETURNING distractor_word_id`,
      [eatId],
    )).rows[0];
    assert.equal(homographRow.distractor_word_id, null);

    // 6. Word text update unlinks stale distractor and links newly matching ones
    const walkDistRow = (await db.query(
      `INSERT INTO public.words_distractor (word_id, distractor, meaning_ko, meaning_en) VALUES ($1, '歩く', '걷다', 'to walk') RETURNING id, distractor_word_id`,
      [eatId],
    )).rows[0];
    assert.equal(walkDistRow.distractor_word_id, null);

    await db.query(`UPDATE public.words SET word = '歩く' WHERE id = $1`, [drinkId]);
    const staleForward = (await db.query(`SELECT distractor_word_id FROM public.words_distractor WHERE id = $1`, [forwardRow.id])).rows[0];
    const newlyLinkedWalk = (await db.query(`SELECT distractor_word_id FROM public.words_distractor WHERE id = $1`, [walkDistRow.id])).rows[0];
    assert.equal(staleForward.distractor_word_id, null);
    assert.equal(Number(newlyLinkedWalk.distractor_word_id), Number(drinkId));

    // 7. ON DELETE SET NULL keeps distractor row intact
    await db.query(`DELETE FROM public.words WHERE id = $1`, [drinkId]);
    const afterDelete = (await db.query(`SELECT id, distractor_word_id FROM public.words_distractor WHERE id = $1`, [walkDistRow.id])).rows[0];
    assert.ok(afterDelete, 'distractor row must remain after linked word deletion');
    assert.equal(afterDelete.distractor_word_id, null);
  } finally {
    await db.close();
  }
});

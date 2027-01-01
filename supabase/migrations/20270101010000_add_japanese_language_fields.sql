-- ===================================================================
-- Add Japanese-specific columns for NihonLingo
-- ===================================================================

-- 1. words: reading, romaji, JLPT level, kanji metadata
ALTER TABLE public.words
  ADD COLUMN IF NOT EXISTS reading TEXT,
  ADD COLUMN IF NOT EXISTS romaji TEXT,
  ADD COLUMN IF NOT EXISTS jlpt_level TEXT,
  ADD COLUMN IF NOT EXISTS kanji_info JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.words
  DROP CONSTRAINT IF EXISTS words_jlpt_level_check;

ALTER TABLE public.words
  ADD CONSTRAINT words_jlpt_level_check
  CHECK (jlpt_level IS NULL OR jlpt_level IN ('N5', 'N4', 'N3', 'N2', 'N1'));

CREATE INDEX IF NOT EXISTS idx_words_jlpt_level ON public.words(jlpt_level);

COMMENT ON COLUMN public.words.reading IS 'Hiragana/katakana reading for the Japanese word (e.g. たべる, でんしゃ).';
COMMENT ON COLUMN public.words.romaji IS 'Romanized pronunciation guide for the Japanese word (e.g. taberu, densha).';
COMMENT ON COLUMN public.words.jlpt_level IS 'JLPT proficiency level (N5, N4, N3, N2, N1).';
COMMENT ON COLUMN public.words.kanji_info IS 'Structured kanji breakdown, pitch accent, and other Japanese word metadata.';

-- 2. sentences: furigana ruby tokens, reading, romaji, scramble chunks
ALTER TABLE public.sentences
  ADD COLUMN IF NOT EXISTS ruby_tokens JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS reading TEXT,
  ADD COLUMN IF NOT EXISTS romaji TEXT,
  ADD COLUMN IF NOT EXISTS scramble_chunks TEXT[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.sentences.ruby_tokens IS 'Ordered array of furigana segments, e.g. [{"surface":"今日","reading":"きょう"},{"surface":"は"}].';
COMMENT ON COLUMN public.sentences.reading IS 'Full hiragana reading of the Japanese sentence.';
COMMENT ON COLUMN public.sentences.romaji IS 'Romanized pronunciation of the Japanese sentence.';
COMMENT ON COLUMN public.sentences.scramble_chunks IS 'Curated bunsetsu chunks used for Japanese sentence scramble practice.';

-- ===================================================================
-- Link words_distractor rows to matching public.words rows (nullable FK)
-- Bidirectional auto-sync with self-link, lang_code, and homograph guards
-- ===================================================================

ALTER TABLE public.words_distractor
  ADD COLUMN IF NOT EXISTS distractor_word_id BIGINT
  REFERENCES public.words(id) ON DELETE SET NULL;

ALTER TABLE public.words_distractor
  DROP CONSTRAINT IF EXISTS words_distractor_no_self_link_check;

ALTER TABLE public.words_distractor
  ADD CONSTRAINT words_distractor_no_self_link_check
  CHECK (distractor_word_id IS NULL OR distractor_word_id <> word_id);

COMMENT ON COLUMN public.words_distractor.distractor_word_id IS
  'Optional FK to public.words(id) when this distractor uniquely matches an existing word in the same lang_code.';

CREATE INDEX IF NOT EXISTS idx_words_distractor_linked_word_id
  ON public.words_distractor(distractor_word_id)
  WHERE distractor_word_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_words_distractor_unlinked_text
  ON public.words_distractor(lower(btrim(distractor)))
  WHERE distractor_word_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_words_lang_normalized_word
  ON public.words(lang_code, lower(btrim(word)));

CREATE OR REPLACE FUNCTION public.find_unique_matching_word_id(
  p_word_text TEXT,
  p_lang_code VARCHAR(5),
  p_exclude_word_id BIGINT DEFAULT NULL
)
RETURNS BIGINT
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_normalized TEXT := lower(btrim(COALESCE(p_word_text, '')));
  v_matched_id BIGINT;
  v_match_count BIGINT;
BEGIN
  IF v_normalized = '' OR p_lang_code IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT MIN(w.id), COUNT(*)
    INTO v_matched_id, v_match_count
  FROM public.words w
  WHERE w.lang_code = p_lang_code
    AND lower(btrim(w.word)) = v_normalized;

  IF v_match_count <> 1 THEN
    RETURN NULL;
  END IF;

  IF p_exclude_word_id IS NOT NULL AND v_matched_id = p_exclude_word_id THEN
    RETURN NULL;
  END IF;

  RETURN v_matched_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_distractor_word_link()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_lang_code VARCHAR(5);
BEGIN
  SELECT w.lang_code
    INTO v_lang_code
  FROM public.words w
  WHERE w.id = NEW.word_id;

  NEW.distractor_word_id := public.find_unique_matching_word_id(
    NEW.distractor,
    v_lang_code,
    NEW.word_id
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_words_distractor_sync_word_link ON public.words_distractor;
CREATE TRIGGER trg_words_distractor_sync_word_link
  BEFORE INSERT OR UPDATE OF distractor, word_id ON public.words_distractor
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_distractor_word_link();

CREATE OR REPLACE FUNCTION public.backfill_distractor_links_for_word()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_old_normalized TEXT;
  v_new_normalized TEXT := lower(btrim(COALESCE(NEW.word, '')));
  v_match_count BIGINT;
  v_old_unique_id BIGINT;
  v_old_match_count BIGINT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_old_normalized := lower(btrim(COALESCE(OLD.word, '')));

    IF OLD.lang_code IS DISTINCT FROM NEW.lang_code OR v_old_normalized IS DISTINCT FROM v_new_normalized THEN
      -- Unlink distractors pointing to NEW.id that no longer match
      UPDATE public.words_distractor wd
      SET distractor_word_id = NULL
      FROM public.words parent
      WHERE parent.id = wd.word_id
        AND wd.distractor_word_id = NEW.id
        AND (
          parent.lang_code IS DISTINCT FROM NEW.lang_code
          OR lower(btrim(wd.distractor)) IS DISTINCT FROM v_new_normalized
        );

      -- If the old (lang_code, word) now has a unique match, link unlinked distractors
      IF v_old_normalized <> '' AND OLD.lang_code IS NOT NULL THEN
        SELECT MIN(w.id), COUNT(*)
          INTO v_old_unique_id, v_old_match_count
        FROM public.words w
        WHERE w.lang_code = OLD.lang_code
          AND lower(btrim(w.word)) = v_old_normalized;

        IF v_old_match_count = 1 THEN
          UPDATE public.words_distractor wd
          SET distractor_word_id = v_old_unique_id
          FROM public.words parent
          WHERE parent.id = wd.word_id
            AND wd.distractor_word_id IS NULL
            AND wd.word_id <> v_old_unique_id
            AND parent.lang_code = OLD.lang_code
            AND lower(btrim(wd.distractor)) = v_old_normalized;
        END IF;
      END IF;
    END IF;
  END IF;

  IF v_new_normalized = '' OR NEW.lang_code IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*)
    INTO v_match_count
  FROM public.words w
  WHERE w.lang_code = NEW.lang_code
    AND lower(btrim(w.word)) = v_new_normalized;

  IF v_match_count = 1 THEN
    UPDATE public.words_distractor wd
    SET distractor_word_id = NEW.id
    FROM public.words parent
    WHERE parent.id = wd.word_id
      AND wd.distractor_word_id IS NULL
      AND wd.word_id <> NEW.id
      AND parent.lang_code = NEW.lang_code
      AND lower(btrim(wd.distractor)) = v_new_normalized;
  ELSIF v_match_count > 1 THEN
    UPDATE public.words_distractor wd
    SET distractor_word_id = NULL
    FROM public.words parent
    WHERE parent.id = wd.word_id
      AND parent.lang_code = NEW.lang_code
      AND lower(btrim(wd.distractor)) = v_new_normalized
      AND wd.distractor_word_id IS NOT NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_words_backfill_distractor_links ON public.words;
CREATE TRIGGER trg_words_backfill_distractor_links
  AFTER INSERT OR UPDATE OF word, lang_code ON public.words
  FOR EACH ROW
  EXECUTE FUNCTION public.backfill_distractor_links_for_word();

-- One-time backfill for existing distractors
UPDATE public.words_distractor wd
SET distractor_word_id = public.find_unique_matching_word_id(
  wd.distractor,
  parent.lang_code,
  wd.word_id
)
FROM public.words parent
WHERE parent.id = wd.word_id
  AND wd.distractor_word_id IS NULL;

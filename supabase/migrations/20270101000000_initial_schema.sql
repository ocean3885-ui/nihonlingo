-- ===================================================================
-- NihonLingo Consolidated Initial Schema (PostgreSQL / Supabase)
-- ===================================================================
-- Squashed from the active schema of 53 historical migrations.
-- Excludes legacy YouTube/video/audio tables, dropped columns,
-- and one-off auth data migrations.
-- ===================================================================

-- ===================================================================
-- 1. Helper Trigger Function
-- ===================================================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ===================================================================
-- 2. Auth & Profiles
-- ===================================================================

CREATE TABLE public.auth_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_auth_users_email ON public.auth_users(email);

DROP TRIGGER IF EXISTS update_auth_users_updated_at ON public.auth_users;
CREATE TRIGGER update_auth_users_updated_at
  BEFORE UPDATE ON public.auth_users
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.auth_users ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_profiles (
  id TEXT PRIMARY KEY,
  email TEXT,
  nickname TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_profiles_email ON public.user_profiles(email);

DROP TRIGGER IF EXISTS update_user_profiles_updated_at ON public.user_profiles;
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.user_profiles.nickname
  IS 'Optional user-chosen display name shown on rankings and profile surfaces.';

-- ===================================================================
-- 3. Languages, Words & Sentences
-- ===================================================================

CREATE TABLE public.languages (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  name_en TEXT,
  name_ko TEXT NOT NULL,
  code TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_languages_name_ko ON public.languages(name_ko);

DROP TRIGGER IF EXISTS update_languages_updated_at ON public.languages;
CREATE TRIGGER update_languages_updated_at
  BEFORE UPDATE ON public.languages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.languages ENABLE ROW LEVEL SECURITY;

INSERT INTO public.languages (name_en, name_ko, code)
SELECT 'Japanese', '일본어', 'ja'
WHERE NOT EXISTS (
  SELECT 1 FROM public.languages WHERE code = 'ja'
);

CREATE TABLE public.words (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  word TEXT NOT NULL,
  lang_code VARCHAR(5) NOT NULL,
  pos TEXT[] NOT NULL DEFAULT '{}',
  meaning_ko JSONB NOT NULL DEFAULT '{}'::jsonb,
  meaning_en JSONB DEFAULT '{}'::jsonb,
  gender TEXT,
  declensions JSONB NOT NULL DEFAULT '{}'::jsonb,
  conjugations JSONB NOT NULL DEFAULT '{}'::jsonb,
  audio_url TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  difficulty INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_words_word ON public.words(word);
CREATE INDEX idx_words_lang_code ON public.words(lang_code);
CREATE INDEX idx_words_is_verified ON public.words(is_verified);
CREATE INDEX idx_words_difficulty ON public.words(difficulty);

DROP TRIGGER IF EXISTS update_words_updated_at ON public.words;
CREATE TRIGGER update_words_updated_at
  BEFORE UPDATE ON public.words
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.words ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.words.gender IS '단어의 성별 (m, f, mf 등)';

CREATE TABLE public.sentences (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  sentence TEXT NOT NULL,
  translation TEXT NOT NULL,
  translation_en TEXT,
  audio_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sentences_sentence ON public.sentences(sentence);

DROP TRIGGER IF EXISTS update_sentences_updated_at ON public.sentences;
CREATE TRIGGER update_sentences_updated_at
  BEFORE UPDATE ON public.sentences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.sentences ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.word_sentence_map (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  word_id BIGINT NOT NULL REFERENCES public.words(id) ON DELETE CASCADE,
  sentence_id BIGINT NOT NULL REFERENCES public.sentences(id) ON DELETE CASCADE,
  used_as TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wsm_word_id ON public.word_sentence_map(word_id);
CREATE INDEX idx_wsm_sentence_id ON public.word_sentence_map(sentence_id);
CREATE UNIQUE INDEX idx_word_sentence_map_unique_word_sentence
  ON public.word_sentence_map(word_id, sentence_id);

ALTER TABLE public.word_sentence_map ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.words_distractor (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  word_id BIGINT NOT NULL REFERENCES public.words(id) ON DELETE CASCADE,
  distractor TEXT NOT NULL,
  meaning_ko TEXT,
  meaning_en TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_words_distractor_word_id ON public.words_distractor(word_id);

DROP TRIGGER IF EXISTS update_words_distractor_updated_at ON public.words_distractor;
CREATE TRIGGER update_words_distractor_updated_at
  BEFORE UPDATE ON public.words_distractor
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.words_distractor ENABLE ROW LEVEL SECURITY;

-- ===================================================================
-- 4. Blog & SEO Content (must precede bundle due to blog_post_slug FK)
-- ===================================================================

CREATE TABLE public.blog_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  category_id UUID REFERENCES public.blog_categories(id) ON DELETE SET NULL,
  image_url TEXT,
  reading_minutes INTEGER NOT NULL DEFAULT 3,
  seo_title TEXT,
  seo_description TEXT,
  og_image_url TEXT,
  canonical_url TEXT,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT blog_posts_status_check
    CHECK (status IN ('draft', 'published', 'archived')),
  CONSTRAINT blog_posts_reading_minutes_check
    CHECK (reading_minutes > 0)
);

CREATE TABLE public.blog_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.blog_post_tags (
  post_id UUID NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.blog_tags(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (post_id, tag_id)
);

CREATE INDEX idx_blog_categories_sort_order
  ON public.blog_categories(sort_order, name);

CREATE INDEX idx_blog_posts_status_published_at
  ON public.blog_posts(status, published_at DESC);

CREATE INDEX idx_blog_posts_category_id
  ON public.blog_posts(category_id);

CREATE INDEX idx_blog_post_tags_tag_id
  ON public.blog_post_tags(tag_id);

ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_post_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read blog categories"
  ON public.blog_categories;
CREATE POLICY "Public can read blog categories"
  ON public.blog_categories
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public can read published blog posts"
  ON public.blog_posts;
CREATE POLICY "Public can read published blog posts"
  ON public.blog_posts
  FOR SELECT
  USING (status = 'published' AND published_at <= NOW());

DROP POLICY IF EXISTS "Public can read blog tags"
  ON public.blog_tags;
CREATE POLICY "Public can read blog tags"
  ON public.blog_tags
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public can read published blog post tags"
  ON public.blog_post_tags;
CREATE POLICY "Public can read published blog post tags"
  ON public.blog_post_tags
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.blog_posts
      WHERE blog_posts.id = blog_post_tags.post_id
        AND blog_posts.status = 'published'
        AND blog_posts.published_at <= NOW()
    )
  );

DROP TRIGGER IF EXISTS update_blog_categories_updated_at ON public.blog_categories;
CREATE TRIGGER update_blog_categories_updated_at
  BEFORE UPDATE ON public.blog_categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_blog_posts_updated_at ON public.blog_posts;
CREATE TRIGGER update_blog_posts_updated_at
  BEFORE UPDATE ON public.blog_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.blog_categories
  IS 'Public blog categories used for grouping published learning articles.';
COMMENT ON TABLE public.blog_posts
  IS 'Database-backed blog articles. Public clients can only read published posts; writes are server-admin only.';
COMMENT ON COLUMN public.blog_posts.content
  IS 'Structured JSON content for intro, sections, CTA, and future renderer blocks.';
COMMENT ON TABLE public.blog_tags
  IS 'Public blog tags used for SEO, discovery, and related content.';
COMMENT ON TABLE public.blog_post_tags
  IS 'Many-to-many relationship between blog posts and blog tags.';

CREATE TABLE public.blog_content_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  slug TEXT,
  category_id UUID REFERENCES public.blog_categories(id) ON DELETE SET NULL,
  target_keywords TEXT[] NOT NULL DEFAULT '{}',
  search_intent TEXT,
  content_angle TEXT,
  audience TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  priority INTEGER NOT NULL DEFAULT 0,
  generated_payload JSONB,
  generated_at TIMESTAMPTZ,
  linked_post_id UUID REFERENCES public.blog_posts(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT blog_content_plans_status_check
    CHECK (status IN ('pending', 'generating', 'ready', 'published', 'paused', 'discarded')),
  CONSTRAINT blog_content_plans_slug_format_check
    CHECK (slug IS NULL OR slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

CREATE UNIQUE INDEX unique_blog_content_plans_slug
  ON public.blog_content_plans(slug)
  WHERE slug IS NOT NULL;

CREATE UNIQUE INDEX unique_blog_content_plans_linked_post_id
  ON public.blog_content_plans(linked_post_id)
  WHERE linked_post_id IS NOT NULL;

CREATE INDEX idx_blog_content_plans_status_priority
  ON public.blog_content_plans(status, priority DESC, created_at DESC);

CREATE INDEX idx_blog_content_plans_category_id
  ON public.blog_content_plans(category_id);

CREATE INDEX idx_blog_content_plans_created_by
  ON public.blog_content_plans(created_by);

CREATE INDEX idx_blog_content_plans_target_keywords
  ON public.blog_content_plans USING GIN(target_keywords);

ALTER TABLE public.blog_content_plans ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS update_blog_content_plans_updated_at ON public.blog_content_plans;
CREATE TRIGGER update_blog_content_plans_updated_at
  BEFORE UPDATE ON public.blog_content_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.blog_content_plans
  IS 'Admin-only blog planning queue used before creating public blog_posts.';
COMMENT ON COLUMN public.blog_content_plans.generated_payload
  IS 'LLM-generated blog JSON awaiting review before it is published into blog_posts.';
COMMENT ON COLUMN public.blog_content_plans.linked_post_id
  IS 'The blog_posts row created from this plan after publishing.';

-- ===================================================================
-- 5. Bundles & Curated Learning
-- ===================================================================

CREATE TABLE public.bundle_category (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_en TEXT,
  description TEXT,
  description_en TEXT,
  icon_image_url TEXT,
  category_image_url TEXT,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_bundle_category_modtime ON public.bundle_category;
CREATE TRIGGER update_bundle_category_modtime
  BEFORE UPDATE ON public.bundle_category
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.bundle_category ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.bundle_category.name_en IS 'English name for the category';
COMMENT ON COLUMN public.bundle_category.description_en IS 'English description for the category';
COMMENT ON COLUMN public.bundle_category.icon_image_url IS 'Representative icon image URL for the bundle category';
COMMENT ON COLUMN public.bundle_category.category_image_url IS 'Representative hero image URL for the bundle category';

CREATE TABLE public.bundle_type (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.bundle_type ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.bundle_type
  IS '번들의 학습 레이아웃 타입을 정의하는 테이블 (RLS 활성화, 서버 전용)';

INSERT INTO public.bundle_type (name, code, description) VALUES
  ('문장 학습형', 'sentence_focus', '문장과 번역을 중심으로 학습하는 기본 레이아웃'),
  ('단어 집중형', 'word_focus', '단어 카드와 뜻풀이를 중심으로 학습하는 레이아웃'),
  ('회화 실습형', 'conversation', '대화문과 오디오를 중심으로 실습하는 레이아웃')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE public.bundle (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.bundle_category(id) ON DELETE SET NULL,
  type_id UUID REFERENCES public.bundle_type(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  title_en TEXT,
  description TEXT,
  description_en TEXT,
  level INTEGER DEFAULT 1, -- 1: 입문, 2: 초급...
  thumbnail_url TEXT,
  image_url TEXT,
  is_published BOOLEAN DEFAULT FALSE,
  access_level TEXT NOT NULL DEFAULT 'free',
  blog_post_slug TEXT REFERENCES public.blog_posts(slug) ON UPDATE CASCADE ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT bundle_access_level_check
    CHECK (access_level IN ('free', 'premium'))
);

CREATE INDEX idx_bundle_category_id ON public.bundle(category_id);
CREATE INDEX idx_bundle_type_id ON public.bundle(type_id);
CREATE INDEX idx_bundle_access_level ON public.bundle(access_level);
CREATE INDEX idx_bundle_blog_post_slug ON public.bundle(blog_post_slug);

DROP TRIGGER IF EXISTS update_bundle_modtime ON public.bundle;
CREATE TRIGGER update_bundle_modtime
  BEFORE UPDATE ON public.bundle
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.bundle ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.bundle.title_en IS 'English title for the bundle';
COMMENT ON COLUMN public.bundle.description_en IS 'English description for the bundle';
COMMENT ON COLUMN public.bundle.image_url IS 'Default image URL used in the bundle learning player when a bundle item has no image.';
COMMENT ON COLUMN public.bundle.access_level IS 'Access tier for bundle learning content. free is public; premium requires an active subscription.';
COMMENT ON COLUMN public.bundle.blog_post_slug IS 'Slug of the blog post providing grammar and sentence explanations for this bundle.';

CREATE TABLE public.bundle_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bundle_id UUID NOT NULL REFERENCES public.bundle(id) ON DELETE CASCADE,
  word_id BIGINT REFERENCES public.words(id) ON DELETE CASCADE,
  sentence_id BIGINT REFERENCES public.sentences(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  speaker_key TEXT,
  speaker_name TEXT,
  speaker_role TEXT,
  audio_url TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT item_must_have_content CHECK (
    (word_id IS NOT NULL) OR (sentence_id IS NOT NULL)
  )
);

CREATE INDEX idx_bundle_items_bundle_id ON public.bundle_items(bundle_id);
CREATE INDEX idx_bundle_items_order ON public.bundle_items(order_index);

ALTER TABLE public.bundle_items ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.bundle_items.image_url IS '해당 문장/단어가 재생될 때 표시될 이미지 URL';
COMMENT ON COLUMN public.bundle_items.speaker_key IS 'Conversation speaker key, such as a, b, or narrator.';
COMMENT ON COLUMN public.bundle_items.speaker_name IS 'Display name for the speaker in conversation-style bundles.';
COMMENT ON COLUMN public.bundle_items.speaker_role IS 'Role label for the speaker, such as customer, staff, friend, or narrator.';
COMMENT ON COLUMN public.bundle_items.audio_url IS 'Bundle item specific audio URL, used before sentences.audio_url when present.';
COMMENT ON COLUMN public.bundle_items.metadata IS 'Additional per-item presentation metadata for bundle layouts.';

CREATE TABLE public.bundle_words (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bundle_id UUID NOT NULL REFERENCES public.bundle(id) ON DELETE CASCADE,
  word_id BIGINT NOT NULL REFERENCES public.words(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_bundle_words_bundle_word UNIQUE (bundle_id, word_id)
);

CREATE INDEX idx_bundle_words_bundle_id ON public.bundle_words(bundle_id);
CREATE INDEX idx_bundle_words_word_id ON public.bundle_words(word_id);

ALTER TABLE public.bundle_words ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to bundle_words"
  ON public.bundle_words FOR SELECT USING (true);

CREATE POLICY "Allow service role full access to bundle_words"
  ON public.bundle_words FOR ALL USING (auth.role() = 'service_role');

COMMENT ON TABLE public.bundle_words
  IS 'Stores curated study words selected by admin for a bundle.';

-- ===================================================================
-- 6. User Learning Interactions, Stats & Review
-- ===================================================================

CREATE TABLE public.user_sentence_interactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT REFERENCES public.auth_users(id) ON DELETE CASCADE NOT NULL,
  sentence_id BIGINT REFERENCES public.sentences(id) ON DELETE CASCADE NOT NULL,

  is_pinned BOOLEAN DEFAULT false,
  memo TEXT,

  proficiency_level INTEGER DEFAULT 0 CHECK (proficiency_level >= 0 AND proficiency_level <= 5),
  correct_count INTEGER DEFAULT 0,
  incorrect_count INTEGER DEFAULT 0,
  streak_count INTEGER DEFAULT 0,
  last_reviewed_at TIMESTAMPTZ,

  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,

  CONSTRAINT user_sentence_correct_count_nonnegative CHECK (correct_count >= 0),
  CONSTRAINT user_sentence_incorrect_count_nonnegative CHECK (incorrect_count >= 0),
  CONSTRAINT user_sentence_streak_count_nonnegative CHECK (streak_count >= 0),
  UNIQUE(user_id, sentence_id)
);

CREATE INDEX idx_user_interactions_pinned
  ON public.user_sentence_interactions(user_id) WHERE is_pinned = true;
CREATE INDEX idx_user_interactions_user_id
  ON public.user_sentence_interactions(user_id);

DROP TRIGGER IF EXISTS update_user_sentence_interactions_updated_at ON public.user_sentence_interactions;
CREATE TRIGGER update_user_sentence_interactions_updated_at
  BEFORE UPDATE ON public.user_sentence_interactions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_sentence_interactions ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_sentence_interactions
  IS '사용자 상호작용 데이터 (RLS 활성화, 정책 없음 = 서버 API 전용)';
COMMENT ON COLUMN public.user_sentence_interactions.proficiency_level
  IS '학습 숙련도 (0:미학습 ~ 5:마스터)';
COMMENT ON COLUMN public.user_sentence_interactions.streak_count
  IS '연속 정답 횟수 (레벨업 판단 기준)';
COMMENT ON COLUMN public.user_sentence_interactions.metadata
  IS 'Additional per-user sentence interaction metadata.';

CREATE TABLE public.user_bundle_interactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT REFERENCES public.auth_users(id) ON DELETE CASCADE NOT NULL,
  bundle_id UUID REFERENCES public.bundle(id) ON DELETE CASCADE NOT NULL,

  is_pinned BOOLEAN DEFAULT false,
  is_started BOOLEAN DEFAULT false,
  is_completed BOOLEAN DEFAULT false,
  progress_ratio NUMERIC(5, 4) DEFAULT 0 CHECK (progress_ratio >= 0 AND progress_ratio <= 1),
  current_bundle_item_id UUID REFERENCES public.bundle_items(id) ON DELETE SET NULL,
  current_practice_item_ids JSONB DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  last_studied_at TIMESTAMPTZ,

  memo TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,

  UNIQUE(user_id, bundle_id)
);

CREATE INDEX idx_user_bundle_interactions_user_id
  ON public.user_bundle_interactions(user_id);
CREATE INDEX idx_user_bundle_interactions_bundle_id
  ON public.user_bundle_interactions(bundle_id);
CREATE INDEX idx_user_bundle_interactions_last_studied
  ON public.user_bundle_interactions(user_id, last_studied_at DESC);
CREATE INDEX idx_user_bundle_interactions_pinned
  ON public.user_bundle_interactions(user_id) WHERE is_pinned = true;

DROP TRIGGER IF EXISTS update_user_bundle_interactions_updated_at ON public.user_bundle_interactions;
CREATE TRIGGER update_user_bundle_interactions_updated_at
  BEFORE UPDATE ON public.user_bundle_interactions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_bundle_interactions ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_bundle_interactions
  IS 'User interaction and progress state for a bundle.';
COMMENT ON COLUMN public.user_bundle_interactions.is_pinned
  IS 'Whether the user saved or pinned this bundle.';
COMMENT ON COLUMN public.user_bundle_interactions.progress_ratio
  IS 'Bundle completion ratio from 0 to 1.';
COMMENT ON COLUMN public.user_bundle_interactions.current_practice_item_ids
  IS 'Map of practice mode keys to current bundle item IDs, e.g. {"quiz": "...", "flashcards": "...", "scramble": "..."}.';

CREATE TABLE public.user_bundle_item_interactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT REFERENCES public.auth_users(id) ON DELETE CASCADE NOT NULL,
  bundle_id UUID REFERENCES public.bundle(id) ON DELETE CASCADE NOT NULL,
  bundle_item_id UUID REFERENCES public.bundle_items(id) ON DELETE CASCADE NOT NULL,

  is_completed BOOLEAN DEFAULT false,
  play_count INTEGER DEFAULT 0 CHECK (play_count >= 0),
  repeat_count INTEGER DEFAULT 0 CHECK (repeat_count >= 0),
  correct_count INTEGER DEFAULT 0 CHECK (correct_count >= 0),
  incorrect_count INTEGER DEFAULT 0 CHECK (incorrect_count >= 0),
  last_played_at TIMESTAMPTZ,
  last_practiced_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,

  memo TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,

  UNIQUE(user_id, bundle_item_id)
);

CREATE INDEX idx_user_bundle_item_interactions_user_bundle
  ON public.user_bundle_item_interactions(user_id, bundle_id);
CREATE INDEX idx_user_bundle_item_interactions_item_id
  ON public.user_bundle_item_interactions(bundle_item_id);
CREATE INDEX idx_user_bundle_item_interactions_last_played
  ON public.user_bundle_item_interactions(user_id, last_played_at DESC);
CREATE INDEX idx_user_bundle_item_interactions_last_practiced
  ON public.user_bundle_item_interactions(user_id, last_practiced_at DESC);

DROP TRIGGER IF EXISTS update_user_bundle_item_interactions_updated_at ON public.user_bundle_item_interactions;
CREATE TRIGGER update_user_bundle_item_interactions_updated_at
  BEFORE UPDATE ON public.user_bundle_item_interactions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_bundle_item_interactions ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_bundle_item_interactions
  IS 'User interaction and progress state for a specific bundle item.';
COMMENT ON COLUMN public.user_bundle_item_interactions.last_practiced_at
  IS 'Last time the user practiced this bundle item in any mode.';

CREATE TABLE public.user_word_interactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT REFERENCES public.auth_users(id) ON DELETE CASCADE NOT NULL,
  word_id BIGINT REFERENCES public.words(id) ON DELETE CASCADE NOT NULL,

  is_pinned BOOLEAN DEFAULT false,
  memo TEXT,
  proficiency_level INTEGER DEFAULT 0 CHECK (proficiency_level >= 0 AND proficiency_level <= 5),
  correct_count INTEGER DEFAULT 0 CHECK (correct_count >= 0),
  incorrect_count INTEGER DEFAULT 0 CHECK (incorrect_count >= 0),
  streak_count INTEGER DEFAULT 0 CHECK (streak_count >= 0),
  last_reviewed_at TIMESTAMPTZ,

  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,

  UNIQUE(user_id, word_id)
);

CREATE INDEX idx_user_word_interactions_user_id
  ON public.user_word_interactions(user_id);
CREATE INDEX idx_user_word_interactions_word_id
  ON public.user_word_interactions(word_id);
CREATE INDEX idx_user_word_interactions_pinned
  ON public.user_word_interactions(user_id) WHERE is_pinned = true;
CREATE INDEX idx_user_word_interactions_review
  ON public.user_word_interactions(user_id, last_reviewed_at DESC);

DROP TRIGGER IF EXISTS update_user_word_interactions_updated_at ON public.user_word_interactions;
CREATE TRIGGER update_user_word_interactions_updated_at
  BEFORE UPDATE ON public.user_word_interactions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_word_interactions ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_word_interactions
  IS 'User interaction and proficiency state for a word.';
COMMENT ON COLUMN public.user_word_interactions.proficiency_level
  IS 'Learning proficiency level from 0 to 5.';

CREATE TABLE public.user_learning_daily_activity (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id TEXT REFERENCES public.auth_users(id) ON DELETE CASCADE NOT NULL,
  activity_date DATE NOT NULL,

  activity_count INTEGER DEFAULT 0 CHECK (activity_count >= 0),
  first_activity_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ,

  earned_stars INTEGER NOT NULL DEFAULT 0 CHECK (earned_stars >= 0),
  completed_sentences INTEGER NOT NULL DEFAULT 0 CHECK (completed_sentences >= 0),
  practiced_words INTEGER NOT NULL DEFAULT 0 CHECK (practiced_words >= 0),
  mastered_sentences INTEGER NOT NULL DEFAULT 0 CHECK (mastered_sentences >= 0),
  mastered_words INTEGER NOT NULL DEFAULT 0 CHECK (mastered_words >= 0),
  total_correct_count INTEGER NOT NULL DEFAULT 0 CHECK (total_correct_count >= 0),
  total_incorrect_count INTEGER NOT NULL DEFAULT 0 CHECK (total_incorrect_count >= 0),
  study_seconds INTEGER NOT NULL DEFAULT 0 CHECK (study_seconds >= 0),

  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,

  UNIQUE(user_id, activity_date)
);

CREATE INDEX idx_user_learning_daily_activity_user_date
  ON public.user_learning_daily_activity(user_id, activity_date DESC);
CREATE INDEX idx_user_learning_daily_activity_last_activity
  ON public.user_learning_daily_activity(user_id, last_activity_at DESC);
CREATE INDEX idx_daily_activity_ranking_stars
  ON public.user_learning_daily_activity(activity_date, earned_stars DESC);
CREATE INDEX idx_daily_activity_ranking_sentences
  ON public.user_learning_daily_activity(activity_date, mastered_sentences DESC);
CREATE INDEX idx_daily_activity_ranking_words
  ON public.user_learning_daily_activity(activity_date, mastered_words DESC);

DROP TRIGGER IF EXISTS update_user_learning_daily_activity_updated_at ON public.user_learning_daily_activity;
CREATE TRIGGER update_user_learning_daily_activity_updated_at
  BEFORE UPDATE ON public.user_learning_daily_activity
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_learning_daily_activity ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_learning_daily_activity
  IS 'One row per user per local activity date for streak and daily learning goal calculations.';
COMMENT ON COLUMN public.user_learning_daily_activity.activity_date
  IS 'The local calendar date that the activity counts toward.';
COMMENT ON COLUMN public.user_learning_daily_activity.activity_count
  IS 'Number of learning activity events recorded on this date.';
COMMENT ON COLUMN public.user_learning_daily_activity.first_activity_at
  IS 'First learning activity timestamp for this date.';
COMMENT ON COLUMN public.user_learning_daily_activity.last_activity_at
  IS 'Most recent learning activity timestamp for this date.';

CREATE TABLE public.user_learning_preferences (
  user_id TEXT PRIMARY KEY REFERENCES public.auth_users(id) ON DELETE CASCADE,
  daily_goal_count INTEGER NOT NULL DEFAULT 20 CHECK (daily_goal_count BETWEEN 1 AND 100),
  daily_goal_metric TEXT NOT NULL DEFAULT 'activity_count' CHECK (daily_goal_metric = 'activity_count'),
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

DROP TRIGGER IF EXISTS update_user_learning_preferences_updated_at ON public.user_learning_preferences;
CREATE TRIGGER update_user_learning_preferences_updated_at
  BEFORE UPDATE ON public.user_learning_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_learning_preferences ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_learning_preferences
  IS 'Per-user learning preferences such as daily learning goal settings.';
COMMENT ON COLUMN public.user_learning_preferences.daily_goal_count
  IS 'Target number of learning sessions for the daily goal card.';
COMMENT ON COLUMN public.user_learning_preferences.daily_goal_metric
  IS 'Metric used to calculate the daily goal. Currently activity_count.';

CREATE TABLE public.user_learning_stats (
  user_id TEXT PRIMARY KEY REFERENCES public.auth_users(id) ON DELETE CASCADE,
  completed_sentences INTEGER NOT NULL DEFAULT 0 CHECK (completed_sentences >= 0),
  earned_stars INTEGER NOT NULL DEFAULT 0 CHECK (earned_stars >= 0),
  practiced_words INTEGER NOT NULL DEFAULT 0 CHECK (practiced_words >= 0),
  total_correct_count INTEGER NOT NULL DEFAULT 0 CHECK (total_correct_count >= 0),
  total_incorrect_count INTEGER NOT NULL DEFAULT 0 CHECK (total_incorrect_count >= 0),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX idx_user_learning_stats_earned_stars
  ON public.user_learning_stats(earned_stars DESC, updated_at DESC);
CREATE INDEX idx_user_learning_stats_completed_sentences
  ON public.user_learning_stats(completed_sentences DESC, updated_at DESC);

DROP TRIGGER IF EXISTS update_user_learning_stats_updated_at ON public.user_learning_stats;
CREATE TRIGGER update_user_learning_stats_updated_at
  BEFORE UPDATE ON public.user_learning_stats
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_learning_stats ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_learning_stats
  IS 'One row per user for accumulated learning progress stats used by dashboards and rankings.';
COMMENT ON COLUMN public.user_learning_stats.completed_sentences
  IS 'Number of bundle item sentences completed by the user.';
COMMENT ON COLUMN public.user_learning_stats.earned_stars
  IS 'Total stars earned from practice modes such as quiz and scramble.';
COMMENT ON COLUMN public.user_learning_stats.practiced_words
  IS 'Number of words the user has practiced or reviewed.';
COMMENT ON COLUMN public.user_learning_stats.total_correct_count
  IS 'Total correct practice answers across tracked learning activities.';
COMMENT ON COLUMN public.user_learning_stats.total_incorrect_count
  IS 'Total incorrect practice answers across tracked learning activities.';

CREATE TABLE public.user_review_attempts (
  user_id TEXT NOT NULL REFERENCES public.auth_users(id) ON DELETE CASCADE,
  attempt_id UUID NOT NULL,
  session_id UUID NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('words', 'sentences')),
  target_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, attempt_id),
  UNIQUE (user_id, session_id, target_type, target_id)
);

ALTER TABLE public.user_review_attempts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_review_sessions (
  user_id TEXT NOT NULL REFERENCES public.auth_users(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('words', 'sentences')),
  mode TEXT NOT NULL,
  selected_count INTEGER NOT NULL CHECK (selected_count BETWEEN 1 AND 40),
  assessed_count INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, session_id)
);

ALTER TABLE public.user_review_sessions ENABLE ROW LEVEL SECURITY;

-- ===================================================================
-- 7. Subscriptions & Paddle Billing
-- ===================================================================

CREATE TABLE public.user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'manual',
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  provider_price_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  last_event_at TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT user_subscriptions_status_check
    CHECK (status IN ('active', 'trialing', 'past_due', 'paused', 'canceled', 'expired'))
);

CREATE INDEX idx_user_subscriptions_user_id
  ON public.user_subscriptions(user_id);
CREATE INDEX idx_user_subscriptions_provider_subscription_id
  ON public.user_subscriptions(provider_subscription_id)
  WHERE provider_subscription_id IS NOT NULL;
CREATE UNIQUE INDEX idx_user_subscriptions_provider_subscription_unique
  ON public.user_subscriptions(provider, provider_subscription_id)
  WHERE provider_subscription_id IS NOT NULL;
CREATE INDEX idx_user_subscriptions_active_lookup
  ON public.user_subscriptions(user_id, status, current_period_end);

ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_subscriptions
  IS 'Subscription state used to determine premium bundle access.';

CREATE TABLE public.paddle_checkout_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  billing_period TEXT NOT NULL CHECK (billing_period IN ('monthly', 'annual')),
  paddle_transaction_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'failed', 'expired')),
  terms_version TEXT NOT NULL,
  terms_accepted_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_paddle_checkout_attempts_one_pending_per_user
  ON public.paddle_checkout_attempts(user_id)
  WHERE status = 'pending';

CREATE INDEX idx_paddle_checkout_attempts_user_created
  ON public.paddle_checkout_attempts(user_id, created_at DESC);

ALTER TABLE public.paddle_checkout_attempts ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.paddle_checkout_attempts
  IS 'Server-created Paddle checkout attempts used for duplicate prevention, terms evidence, and success verification.';

CREATE TABLE public.paddle_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  occurred_at TIMESTAMPTZ,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.paddle_webhook_events ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.paddle_webhook_events
  IS 'Processed Paddle webhook event IDs used for idempotency.';

-- ===================================================================
-- 8. Admin Staging, AI Generation & Board
-- ===================================================================

CREATE TABLE public.admin_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT REFERENCES public.auth_users(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX idx_admin_drafts_user_type ON public.admin_drafts(user_id, type);

ALTER TABLE public.admin_drafts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bundle_generation_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.bundle_category(id) ON DELETE CASCADE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'ready', 'converted', 'archived')),
  notes TEXT,
  created_by UUID,
  converted_bundle_id UUID REFERENCES public.bundle(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bundle_generation_drafts_category
  ON public.bundle_generation_drafts(category_id, updated_at DESC);

DROP TRIGGER IF EXISTS update_bundle_generation_drafts_updated_at ON public.bundle_generation_drafts;
CREATE TRIGGER update_bundle_generation_drafts_updated_at
  BEFORE UPDATE ON public.bundle_generation_drafts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.bundle_generation_drafts ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.bundle_generation_drafts
  IS 'Admin-only staging area for AI-assisted bundle sentence generation.';

CREATE TABLE public.bundle_generation_prompts (
  category_id UUID PRIMARY KEY REFERENCES public.bundle_category(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  updated_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_bundle_generation_prompts_updated_at ON public.bundle_generation_prompts;
CREATE TRIGGER update_bundle_generation_prompts_updated_at
  BEFORE UPDATE ON public.bundle_generation_prompts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.bundle_generation_prompts ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.bundle_generation_prompts
  IS 'Admin-only category-specific prompts for AI-assisted bundle generation.';

CREATE TABLE public.distractor_generation_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status TEXT NOT NULL DEFAULT 'generating',
  total_count INTEGER NOT NULL DEFAULT 0 CHECK (total_count >= 0),
  success_count INTEGER NOT NULL DEFAULT 0 CHECK (success_count >= 0),
  failed_count INTEGER NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  report_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID,
  reviewed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT distractor_generation_batches_status_check
    CHECK (status IN ('generating', 'review_pending', 'published', 'failed', 'discarded'))
);

CREATE INDEX idx_distractor_generation_batches_status
  ON public.distractor_generation_batches(status, created_at DESC);

DROP TRIGGER IF EXISTS update_distractor_generation_batches_updated_at ON public.distractor_generation_batches;
CREATE TRIGGER update_distractor_generation_batches_updated_at
  BEFORE UPDATE ON public.distractor_generation_batches
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.distractor_generation_batches ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.distractor_generation_batches
  IS 'Admin-only AI distractor generation batches awaiting review before publication.';

CREATE TABLE public.distractor_generation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.distractor_generation_batches(id) ON DELETE CASCADE,
  word_id BIGINT NOT NULL REFERENCES public.words(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'generated', 'failed', 'published', 'rejected')),
  source_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_json JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, word_id)
);

CREATE INDEX idx_distractor_generation_items_batch
  ON public.distractor_generation_items(batch_id, status);

DROP TRIGGER IF EXISTS update_distractor_generation_items_updated_at ON public.distractor_generation_items;
CREATE TRIGGER update_distractor_generation_items_updated_at
  BEFORE UPDATE ON public.distractor_generation_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.distractor_generation_items ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.distractor_generation_items
  IS 'Per-word generated distractor drafts and their review decisions.';

CREATE TABLE public.board_posts (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  user_id TEXT NOT NULL,
  user_email TEXT,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  file_name TEXT,
  file_path TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_board_posts_created_at ON public.board_posts(created_at DESC);
CREATE INDEX idx_board_posts_user_id ON public.board_posts(user_id);

DROP TRIGGER IF EXISTS update_board_posts_updated_at ON public.board_posts;
CREATE TRIGGER update_board_posts_updated_at
  BEFORE UPDATE ON public.board_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.board_posts ENABLE ROW LEVEL SECURITY;

-- ===================================================================
-- 9. RPC Functions
-- ===================================================================

CREATE OR REPLACE FUNCTION public.get_words_without_distractors(limit_count INT DEFAULT 100)
RETURNS TABLE (id BIGINT, word TEXT) AS $$
BEGIN
  RETURN QUERY
  SELECT w.id, w.word
  FROM public.words w
  LEFT JOIN public.words_distractor wd ON w.id = wd.word_id
  WHERE wd.id IS NULL
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.increment_user_learning_stats(
  p_user_id TEXT,
  p_completed_sentences_delta INTEGER DEFAULT 0,
  p_earned_stars_delta INTEGER DEFAULT 0,
  p_practiced_words_delta INTEGER DEFAULT 0,
  p_total_correct_delta INTEGER DEFAULT 0,
  p_total_incorrect_delta INTEGER DEFAULT 0
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO public.user_learning_stats (
    user_id,
    completed_sentences,
    earned_stars,
    practiced_words,
    total_correct_count,
    total_incorrect_count
  )
  VALUES (
    p_user_id,
    GREATEST(p_completed_sentences_delta, 0),
    GREATEST(p_earned_stars_delta, 0),
    GREATEST(p_practiced_words_delta, 0),
    GREATEST(p_total_correct_delta, 0),
    GREATEST(p_total_incorrect_delta, 0)
  )
  ON CONFLICT (user_id) DO UPDATE SET
    completed_sentences = public.user_learning_stats.completed_sentences + GREATEST(p_completed_sentences_delta, 0),
    earned_stars = public.user_learning_stats.earned_stars + GREATEST(p_earned_stars_delta, 0),
    practiced_words = public.user_learning_stats.practiced_words + GREATEST(p_practiced_words_delta, 0),
    total_correct_count = public.user_learning_stats.total_correct_count + GREATEST(p_total_correct_delta, 0),
    total_incorrect_count = public.user_learning_stats.total_incorrect_count + GREATEST(p_total_incorrect_delta, 0),
    updated_at = timezone('utc'::text, now());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION public.increment_user_learning_stats(TEXT, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER)
  IS 'Atomically increments accumulated learning stats for a user.';

REVOKE ALL ON FUNCTION public.increment_user_learning_stats(TEXT, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_user_learning_stats(TEXT, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION public.increment_user_learning_daily_activity(
  p_user_id TEXT,
  p_activity_date DATE,
  p_earned_stars_delta INTEGER DEFAULT 0,
  p_completed_sentences_delta INTEGER DEFAULT 0,
  p_practiced_words_delta INTEGER DEFAULT 0,
  p_mastered_sentences_delta INTEGER DEFAULT 0,
  p_mastered_words_delta INTEGER DEFAULT 0,
  p_total_correct_delta INTEGER DEFAULT 0,
  p_total_incorrect_delta INTEGER DEFAULT 0,
  p_study_seconds_delta INTEGER DEFAULT 0
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO public.user_learning_daily_activity (
    user_id,
    activity_date,
    activity_count,
    first_activity_at,
    last_activity_at,
    earned_stars,
    completed_sentences,
    practiced_words,
    mastered_sentences,
    mastered_words,
    total_correct_count,
    total_incorrect_count,
    study_seconds
  )
  VALUES (
    p_user_id,
    p_activity_date,
    1,
    timezone('utc'::text, now()),
    timezone('utc'::text, now()),
    GREATEST(p_earned_stars_delta, 0),
    GREATEST(p_completed_sentences_delta, 0),
    GREATEST(p_practiced_words_delta, 0),
    GREATEST(p_mastered_sentences_delta, 0),
    GREATEST(p_mastered_words_delta, 0),
    GREATEST(p_total_correct_delta, 0),
    GREATEST(p_total_incorrect_delta, 0),
    GREATEST(p_study_seconds_delta, 0)
  )
  ON CONFLICT (user_id, activity_date) DO UPDATE SET
    activity_count = public.user_learning_daily_activity.activity_count + 1,
    last_activity_at = timezone('utc'::text, now()),
    earned_stars = public.user_learning_daily_activity.earned_stars + GREATEST(p_earned_stars_delta, 0),
    completed_sentences = public.user_learning_daily_activity.completed_sentences + GREATEST(p_completed_sentences_delta, 0),
    practiced_words = public.user_learning_daily_activity.practiced_words + GREATEST(p_practiced_words_delta, 0),
    mastered_sentences = public.user_learning_daily_activity.mastered_sentences + GREATEST(p_mastered_sentences_delta, 0),
    mastered_words = public.user_learning_daily_activity.mastered_words + GREATEST(p_mastered_words_delta, 0),
    total_correct_count = public.user_learning_daily_activity.total_correct_count + GREATEST(p_total_correct_delta, 0),
    total_incorrect_count = public.user_learning_daily_activity.total_incorrect_count + GREATEST(p_total_incorrect_delta, 0),
    study_seconds = public.user_learning_daily_activity.study_seconds + GREATEST(p_study_seconds_delta, 0),
    updated_at = timezone('utc'::text, now());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON FUNCTION public.increment_user_learning_daily_activity(TEXT, DATE, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER)
  IS 'Atomically increments daily activity stats for leaderboard and streak calculations.';

REVOKE ALL ON FUNCTION public.increment_user_learning_daily_activity(TEXT, DATE, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_user_learning_daily_activity(TEXT, DATE, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION public.commit_review_attempt(
  p_user_id text, p_payload jsonb, p_changes jsonb, p_deltas jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  previous public.user_review_attempts;
  change jsonb;
  tbl text;
  key_name text;
  key_value text;
  current_row jsonb;
  cols text;
  assignments text;
  activity_day date := (now() AT TIME ZONE 'Asia/Seoul')::date;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('review:' || p_user_id, 0));
  SELECT * INTO previous FROM public.user_review_attempts
    WHERE user_id = p_user_id AND (attempt_id = (p_payload->>'attemptId')::uuid
      OR (session_id = (p_payload->>'sessionId')::uuid AND target_type = p_payload->>'type' AND target_id = p_payload->>'targetId'));
  IF FOUND THEN
    IF previous.payload <> p_payload THEN RAISE EXCEPTION 'Review attempt conflict' USING ERRCODE = '23505'; END IF;
    RETURN jsonb_build_object('saved', true, 'duplicate', true);
  END IF;
  IF jsonb_typeof(p_changes) <> 'array' OR jsonb_array_length(p_changes) = 0 THEN
    RAISE EXCEPTION 'Missing review changes';
  END IF;

  FOR change IN SELECT value FROM jsonb_array_elements(p_changes) LOOP
    tbl := change->>'table';
    key_name := CASE tbl
      WHEN 'user_word_interactions' THEN 'word_id'
      WHEN 'user_sentence_interactions' THEN 'sentence_id'
      WHEN 'user_bundle_item_interactions' THEN 'bundle_item_id'
      WHEN 'user_bundle_interactions' THEN 'bundle_id' ELSE NULL END;
    IF key_name IS NULL THEN RAISE EXCEPTION 'Invalid review table'; END IF;
    key_value := change->>'key';
    EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE user_id = $1 AND %I::text = $2 FOR UPDATE', tbl, key_name)
      INTO current_row USING p_user_id, key_value;
    IF COALESCE(current_row, 'null'::jsonb) IS DISTINCT FROM change->'before' THEN
      RAISE EXCEPTION 'Review snapshot changed' USING ERRCODE = '40001';
    END IF;
  END LOOP;

  INSERT INTO public.user_learning_stats(user_id, completed_sentences, earned_stars, practiced_words, total_correct_count, total_incorrect_count, metadata)
  SELECT p_user_id,
    (SELECT count(*) FROM public.user_bundle_item_interactions WHERE user_id=p_user_id AND is_completed),
    (SELECT count(*) FROM public.user_bundle_item_interactions i CROSS JOIN (VALUES ('quiz'),('scramble'),('wordfill')) m(mode)
      WHERE i.user_id=p_user_id AND (COALESCE((i.metadata->'practice_modes'->m.mode->>'correct_count')::int,0)>0 OR NULLIF(i.metadata->'practice_modes'->m.mode->>'first_correct_at','') IS NOT NULL)),
    (SELECT count(*) FROM public.user_word_interactions WHERE user_id=p_user_id AND last_reviewed_at IS NOT NULL),
    COALESCE((SELECT sum(correct_count) FROM public.user_bundle_item_interactions WHERE user_id=p_user_id),0)
      + COALESCE((SELECT sum(COALESCE((metadata->>'standalone_correct_count')::int,0)) FROM public.user_word_interactions WHERE user_id=p_user_id AND last_reviewed_at IS NOT NULL),0),
    COALESCE((SELECT sum(incorrect_count) FROM public.user_bundle_item_interactions WHERE user_id=p_user_id),0)
      + COALESCE((SELECT sum(COALESCE((metadata->>'standalone_incorrect_count')::int,0)) FROM public.user_word_interactions WHERE user_id=p_user_id AND last_reviewed_at IS NOT NULL),0),
    jsonb_build_object('seeded_from_interactions_at', now())
  ON CONFLICT(user_id) DO NOTHING;

  FOR change IN SELECT value FROM jsonb_array_elements(p_changes) LOOP
    IF change->'values' = '{}'::jsonb THEN CONTINUE; END IF;
    tbl := change->>'table';
    key_name := CASE tbl WHEN 'user_word_interactions' THEN 'word_id' WHEN 'user_sentence_interactions' THEN 'sentence_id'
      WHEN 'user_bundle_item_interactions' THEN 'bundle_item_id' ELSE 'bundle_id' END;
    IF (change->'values') ?| ARRAY['id','user_id','created_at', key_name] THEN RAISE EXCEPTION 'Invalid review fields'; END IF;
    SELECT string_agg(format('%I', k), ', '), string_agg(format('%I = EXCLUDED.%I', k, k), ', ')
      INTO cols, assignments FROM jsonb_object_keys(change->'values') k;
    EXECUTE format('INSERT INTO public.%I (user_id, %I, %s) SELECT user_id, %I, %s FROM jsonb_populate_record(NULL::public.%I, $1) ON CONFLICT (user_id, %I) DO UPDATE SET %s',
      tbl, key_name, cols, key_name, cols, tbl, key_name, assignments)
      USING (change->'values') || jsonb_build_object('user_id', p_user_id, key_name, change->>'key');
  END LOOP;

  PERFORM public.increment_user_learning_stats(p_user_id,
    COALESCE((p_deltas->>'sentences')::int,0), COALESCE((p_deltas->>'stars')::int,0), COALESCE((p_deltas->>'words')::int,0),
    (p_payload->>'correct')::boolean::int, (NOT (p_payload->>'correct')::boolean)::int);
  PERFORM public.increment_user_learning_daily_activity(p_user_id, activity_day,
    COALESCE((p_deltas->>'stars')::int,0), COALESCE((p_deltas->>'sentences')::int,0), COALESCE((p_deltas->>'dailyWords')::int,0),
    COALESCE((p_deltas->>'masteredSentences')::int,0), COALESCE((p_deltas->>'masteredWords')::int,0),
    (p_payload->>'correct')::boolean::int, (NOT (p_payload->>'correct')::boolean)::int, 0);
  UPDATE public.user_learning_daily_activity SET metadata = COALESCE(metadata,'{}'::jsonb) || jsonb_build_object(
    'last_activity_type','practice_result','last_practice_mode',p_payload->>'mode','last_is_correct',(p_payload->>'correct')::boolean,
    'time_zone','Asia/Seoul','activity_types', COALESCE(metadata->'activity_types','{}'::jsonb) || jsonb_build_object('practice_result',COALESCE((metadata->'activity_types'->>'practice_result')::int,0)+1))
    WHERE user_id=p_user_id AND activity_date=activity_day;
  INSERT INTO public.user_review_attempts(user_id, attempt_id, session_id, target_type, target_id, payload)
    VALUES(p_user_id, (p_payload->>'attemptId')::uuid, (p_payload->>'sessionId')::uuid, p_payload->>'type', p_payload->>'targetId', p_payload);
  RETURN jsonb_build_object('saved',true,'duplicate',false);
END;
$$;

REVOKE ALL ON FUNCTION public.commit_review_attempt(text,jsonb,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.commit_review_attempt(text,jsonb,jsonb,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.record_review_session(
  p_user_id text, p_session_id uuid, p_type text, p_mode text, p_count integer, p_ended boolean
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE existing public.user_review_sessions;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('review:' || p_user_id, 0));
  INSERT INTO public.user_review_sessions(user_id,session_id,target_type,mode,selected_count)
    VALUES(p_user_id,p_session_id,p_type,p_mode,p_count) ON CONFLICT DO NOTHING;
  SELECT * INTO existing FROM public.user_review_sessions WHERE user_id=p_user_id AND session_id=p_session_id;
  IF existing.target_type<>p_type OR existing.mode<>p_mode OR existing.selected_count<>p_count THEN
    RAISE EXCEPTION 'Session conflict' USING ERRCODE='23505';
  END IF;
  IF p_ended THEN
    UPDATE public.user_review_sessions SET ended_at=COALESCE(ended_at,now()),
      assessed_count=(SELECT count(*) FROM public.user_review_attempts WHERE user_id=p_user_id AND session_id=p_session_id),
      correct_count=(SELECT count(*) FROM public.user_review_attempts WHERE user_id=p_user_id AND session_id=p_session_id AND (payload->>'correct')::boolean)
      WHERE user_id=p_user_id AND session_id=p_session_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.record_review_session(text,uuid,text,text,integer,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_review_session(text,uuid,text,text,integer,boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.publish_distractor_generation_batch(
  p_batch_id UUID,
  p_reviewed_by UUID,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  batch_row public.distractor_generation_batches%ROWTYPE;
  review_item JSONB;
  distractor_item JSONB;
  target_item public.distractor_generation_items%ROWTYPE;
  published_count INTEGER := 0;
  replaced_word_count INTEGER := 0;
  deleted_count INTEGER := 0;
  total_deleted_count INTEGER := 0;
  approved_distractor_count INTEGER := 0;
  distinct_distractor_count INTEGER := 0;
  decision TEXT;
BEGIN
  SELECT *
  INTO batch_row
  FROM public.distractor_generation_batches
  WHERE id = p_batch_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '생성 배치를 찾을 수 없습니다.';
  END IF;

  IF batch_row.status <> 'review_pending' THEN
    RAISE EXCEPTION '검수 대기 상태의 배치만 반영할 수 있습니다.';
  END IF;

  IF jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION '검수 항목 배열이 필요합니다.';
  END IF;

  FOR review_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    SELECT *
    INTO target_item
    FROM public.distractor_generation_items
    WHERE id = (review_item->>'item_id')::UUID
      AND batch_id = p_batch_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION '배치에 속하지 않은 검수 항목입니다.';
    END IF;

    decision := COALESCE(review_item->>'decision', 'rejected');

    IF decision = 'approved' AND target_item.status = 'generated' THEN
      SELECT
        count(*),
        count(DISTINCT lower(btrim(value->>'word')))
      INTO approved_distractor_count, distinct_distractor_count
      FROM jsonb_array_elements(COALESCE(review_item->'distractors', '[]'::jsonb))
      WHERE COALESCE((value->>'approved')::BOOLEAN, FALSE) = TRUE;

      IF approved_distractor_count <> 6 THEN
        RAISE EXCEPTION '단어 ID %는 정확히 6개의 오답을 승인해야 합니다.', target_item.word_id;
      END IF;

      IF distinct_distractor_count <> 6 THEN
        RAISE EXCEPTION '단어 ID %의 승인 오답에 중복이 있습니다.', target_item.word_id;
      END IF;

      IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(COALESCE(review_item->'distractors', '[]'::jsonb))
        WHERE COALESCE((value->>'approved')::BOOLEAN, FALSE) = TRUE
          AND (
            btrim(COALESCE(value->>'word', '')) = ''
            OR btrim(COALESCE(value->>'meaning_ko', '')) = ''
            OR btrim(COALESCE(value->>'meaning_en', '')) = ''
            OR lower(btrim(value->>'word')) =
              lower(btrim(COALESCE(target_item.source_snapshot->>'word', '')))
          )
      ) THEN
        RAISE EXCEPTION '단어 ID %의 승인 오답에 빈 값 또는 원본 단어와 동일한 값이 있습니다.', target_item.word_id;
      END IF;

      DELETE FROM public.words_distractor
      WHERE word_id = target_item.word_id;

      GET DIAGNOSTICS deleted_count = ROW_COUNT;
      total_deleted_count := total_deleted_count + deleted_count;

      FOR distractor_item IN
        SELECT value
        FROM jsonb_array_elements(COALESCE(review_item->'distractors', '[]'::jsonb))
      LOOP
        IF COALESCE((distractor_item->>'approved')::BOOLEAN, FALSE) = FALSE THEN
          CONTINUE;
        END IF;

        INSERT INTO public.words_distractor (
          word_id,
          distractor,
          meaning_ko,
          meaning_en
        ) VALUES (
          target_item.word_id,
          btrim(distractor_item->>'word'),
          NULLIF(btrim(distractor_item->>'meaning_ko'), ''),
          NULLIF(btrim(distractor_item->>'meaning_en'), '')
        );

        published_count := published_count + 1;
      END LOOP;

      replaced_word_count := replaced_word_count + 1;

      UPDATE public.distractor_generation_items
      SET
        status = 'published',
        review_json = review_item,
        reviewed_at = NOW()
      WHERE id = target_item.id;
    ELSE
      UPDATE public.distractor_generation_items
      SET
        status = CASE WHEN target_item.status = 'failed' THEN 'failed' ELSE 'rejected' END,
        review_json = review_item,
        reviewed_at = NOW()
      WHERE id = target_item.id;
    END IF;
  END LOOP;

  IF replaced_word_count = 0 THEN
    RAISE EXCEPTION '교체할 승인 단어가 없습니다.';
  END IF;

  UPDATE public.distractor_generation_batches
  SET
    status = 'published',
    reviewed_by = p_reviewed_by,
    reviewed_at = NOW(),
    report_json = jsonb_build_object(
      'replaced_word_count', replaced_word_count,
      'deleted_distractor_count', total_deleted_count,
      'published_distractor_count', published_count,
      'replacement_count_per_word', 6
    )
  WHERE id = p_batch_id;

  RETURN jsonb_build_object(
    'replacedWordCount', replaced_word_count,
    'deletedDistractorCount', total_deleted_count,
    'publishedDistractorCount', published_count,
    'replacementCountPerWord', 6
  );
END;
$$;

REVOKE ALL ON FUNCTION public.publish_distractor_generation_batch(UUID, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_distractor_generation_batch(UUID, UUID, JSONB) TO service_role;

CREATE OR REPLACE FUNCTION public.publish_distractor_generation_items(
  p_batch_id UUID,
  p_reviewed_by UUID,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  batch_row public.distractor_generation_batches%ROWTYPE;
  review_item JSONB;
  distractor_item JSONB;
  target_item public.distractor_generation_items%ROWTYPE;
  replaced_word_count INTEGER := 0;
  published_distractor_count INTEGER := 0;
  deleted_count INTEGER := 0;
  total_deleted_count INTEGER := 0;
  distractor_count INTEGER := 0;
  distinct_distractor_count INTEGER := 0;
  remaining_count INTEGER := 0;
  batch_completed BOOLEAN := FALSE;
BEGIN
  SELECT *
  INTO batch_row
  FROM public.distractor_generation_batches
  WHERE id = p_batch_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '생성 배치를 찾을 수 없습니다.';
  END IF;

  IF batch_row.status <> 'review_pending' THEN
    RAISE EXCEPTION '검수 대기 상태의 배치만 반영할 수 있습니다.';
  END IF;

  IF jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION '등록할 단어 배열이 필요합니다.';
  END IF;

  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION '등록할 단어 배열이 필요합니다.';
  END IF;

  FOR review_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    SELECT *
    INTO target_item
    FROM public.distractor_generation_items
    WHERE id = (review_item->>'item_id')::UUID
      AND batch_id = p_batch_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION '배치에 속하지 않은 검수 항목입니다.';
    END IF;

    IF target_item.status <> 'generated' THEN
      RAISE EXCEPTION '단어 ID %는 등록 가능한 생성 상태가 아닙니다.', target_item.word_id;
    END IF;

    SELECT
      count(*),
      count(DISTINCT lower(btrim(value->>'word')))
    INTO distractor_count, distinct_distractor_count
    FROM jsonb_array_elements(COALESCE(review_item->'distractors', '[]'::jsonb));

    IF distractor_count <> 6 THEN
      RAISE EXCEPTION '단어 ID %는 정확히 6개의 오답이 필요합니다.', target_item.word_id;
    END IF;

    IF distinct_distractor_count <> 6 THEN
      RAISE EXCEPTION '단어 ID %의 오답에 중복이 있습니다.', target_item.word_id;
    END IF;

    IF EXISTS (
      SELECT 1
      FROM jsonb_array_elements(COALESCE(review_item->'distractors', '[]'::jsonb))
      WHERE
        btrim(COALESCE(value->>'word', '')) = ''
        OR btrim(COALESCE(value->>'meaning_ko', '')) = ''
        OR btrim(COALESCE(value->>'meaning_en', '')) = ''
        OR lower(btrim(value->>'word')) =
          lower(btrim(COALESCE(target_item.source_snapshot->>'word', '')))
    ) THEN
      RAISE EXCEPTION '단어 ID %의 오답에 빈 값 또는 원본 단어와 동일한 값이 있습니다.', target_item.word_id;
    END IF;

    DELETE FROM public.words_distractor
    WHERE word_id = target_item.word_id;

    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    total_deleted_count := total_deleted_count + deleted_count;

    FOR distractor_item IN
      SELECT value
      FROM jsonb_array_elements(review_item->'distractors')
    LOOP
      INSERT INTO public.words_distractor (
        word_id,
        distractor,
        meaning_ko,
        meaning_en
      ) VALUES (
        target_item.word_id,
        btrim(distractor_item->>'word'),
        btrim(distractor_item->>'meaning_ko'),
        btrim(distractor_item->>'meaning_en')
      );

      published_distractor_count := published_distractor_count + 1;
    END LOOP;

    UPDATE public.distractor_generation_items
    SET
      status = 'published',
      review_json = jsonb_build_object(
        'decision', 'approved',
        'distractors', review_item->'distractors'
      ),
      reviewed_at = NOW()
    WHERE id = target_item.id;

    replaced_word_count := replaced_word_count + 1;
  END LOOP;

  SELECT count(*)
  INTO remaining_count
  FROM public.distractor_generation_items
  WHERE batch_id = p_batch_id
    AND status = 'generated';

  batch_completed := remaining_count = 0;

  UPDATE public.distractor_generation_batches
  SET
    status = CASE WHEN batch_completed THEN 'published' ELSE 'review_pending' END,
    reviewed_by = p_reviewed_by,
    reviewed_at = CASE WHEN batch_completed THEN NOW() ELSE reviewed_at END,
    report_json = COALESCE(report_json, '{}'::jsonb) || jsonb_build_object(
      'last_replaced_word_count', replaced_word_count,
      'last_deleted_distractor_count', total_deleted_count,
      'last_published_distractor_count', published_distractor_count,
      'remaining_review_count', remaining_count,
      'replacement_count_per_word', 6
    )
  WHERE id = p_batch_id;

  RETURN jsonb_build_object(
    'replacedWordCount', replaced_word_count,
    'deletedDistractorCount', total_deleted_count,
    'publishedDistractorCount', published_distractor_count,
    'remainingCount', remaining_count,
    'batchCompleted', batch_completed,
    'replacementCountPerWord', 6
  );
END;
$$;

REVOKE ALL ON FUNCTION public.publish_distractor_generation_items(UUID, UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_distractor_generation_items(UUID, UUID, JSONB) TO service_role;

CREATE OR REPLACE FUNCTION public.discard_distractor_generation_batch(
  p_batch_id UUID,
  p_reviewed_by UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  batch_row public.distractor_generation_batches%ROWTYPE;
  discarded_item_count INTEGER := 0;
BEGIN
  SELECT *
  INTO batch_row
  FROM public.distractor_generation_batches
  WHERE id = p_batch_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '생성 배치를 찾을 수 없습니다.';
  END IF;

  IF batch_row.status <> 'review_pending' THEN
    RAISE EXCEPTION '검수 대기 상태의 배치만 폐기할 수 있습니다.';
  END IF;

  UPDATE public.distractor_generation_items
  SET
    status = 'rejected',
    review_json = jsonb_build_object(
      'decision', 'discarded',
      'discarded_at', NOW()
    ),
    reviewed_at = NOW()
  WHERE batch_id = p_batch_id
    AND status = 'generated';

  GET DIAGNOSTICS discarded_item_count = ROW_COUNT;

  UPDATE public.distractor_generation_batches
  SET
    status = 'discarded',
    reviewed_by = p_reviewed_by,
    reviewed_at = NOW(),
    report_json = COALESCE(report_json, '{}'::jsonb) || jsonb_build_object(
      'discarded', TRUE,
      'discarded_item_count', discarded_item_count
    )
  WHERE id = p_batch_id;

  RETURN jsonb_build_object(
    'batchId', p_batch_id,
    'discardedItemCount', discarded_item_count,
    'status', 'discarded'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.discard_distractor_generation_batch(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.discard_distractor_generation_batch(UUID, UUID) TO service_role;

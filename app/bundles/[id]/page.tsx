import { getBundle, getBundleStudyWordIds, getNextRecommendedBundle, listBundleItems } from '@/lib/supabase/services/bundles';
import { getBundleProgressSummary } from '@/lib/supabase/services/bundle-progress';
import { listUserWordInteractions } from '@/lib/supabase/services/user-interactions';
import { getBundleReviewSummary } from '@/lib/supabase/services/learning-review';
import { getLinkedBlogPostSummary } from '@/lib/supabase/services/blog';
import { getPracticeWordTargets } from '@/lib/practice/registry';
import { calculateBundleWordProgress } from '@/lib/practice/progress';
import Link from 'next/link';
import { getAppUserFromServer, getDisplayLanguage } from '@/lib/auth/app-user';
import { getBundleAccess } from '@/lib/bundle-access';
import { notFound } from 'next/navigation';
import BundleDetailHubClient from './BundleDetailHubClient';

interface BundleDetailsPageProps {
  searchParams: Promise<{ from?: string | string[] }>;
  params: Promise<{
    id: string;
  }>;
}

const translations = {
  ko: {
    bundleNotFound: '번들을 찾을 수 없습니다.',
    backToList: '목록으로 돌아가기',
    general: '일반',
    noDescription: '이 번들에 대한 설명이 없습니다.',
    totalItems: (count: number) => `총 ${count}개의 항목`,
  },
  en: {
    bundleNotFound: 'Bundle not found.',
    backToList: 'Back to List',
    general: 'General',
    noDescription: 'No description provided for this bundle.',
    totalItems: (count: number) => `Total ${count} items`,
  }
};

export default async function BundleDetailsPage({ params, searchParams }: BundleDetailsPageProps) {
  const { id } = await params;
  const { from } = await searchParams;
  const [bundle, items, user, lang, studyWordIds] = await Promise.all([
    getBundle(id),
    listBundleItems(id),
    getAppUserFromServer(),
    getDisplayLanguage(),
    getBundleStudyWordIds(id),
  ]);
  const t = translations[lang];

  if (!bundle) {
    return (
      <div className="-my-4 sm:-my-8 w-screen ml-[calc(50%-50vw)] min-h-[calc(100vh-5rem)] bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk transition-colors duration-300">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-16 py-20 text-center">
          <h1 className="font-editorial text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {t.bundleNotFound}
          </h1>
          <Link
            href="/bundles"
            className="mt-5 inline-flex items-center justify-center rounded-full bg-editorial-primary px-6 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
          >
            {t.backToList}
          </Link>
        </div>
      </div>
    );
  }

  const access = await getBundleAccess(bundle, user);
  if (access.reason === 'unpublished') notFound();

  const wordTargets = getPracticeWordTargets(items, 'spelling', lang, studyWordIds);
  const wordIds = wordTargets.map((target) => target.word.id);

  const [progress, userWordInteractions, reviewSummary, linkedBlogPost] = await Promise.all([
    getBundleProgressSummary(user?.id, bundle.id, items.length),
    user && wordIds.length > 0 ? listUserWordInteractions(user.id, wordIds) : Promise.resolve([]),
    user ? getBundleReviewSummary(user.id, bundle.id) : Promise.resolve({ availableSentences: 0, availableWords: 0, availableTotal: 0, nextReviewAt: null }),
    getLinkedBlogPostSummary(bundle.blog_post_slug),
  ]);

  const wordProgress = progress.completion?.wordProgress || calculateBundleWordProgress(wordTargets, userWordInteractions);
  const nextRecommendedBundle = progress.completion?.isCompleted
    ? await getNextRecommendedBundle(bundle, user?.id)
    : null;

  return (
    <BundleDetailHubClient
      bundle={bundle}
      items={items}
      language={lang}
      fromLearn={from === 'learn'}
      progress={progress}
      isLoggedIn={Boolean(user)}
      access={access}
      wordProgress={wordProgress}
      reviewSummary={reviewSummary}
      linkedBlogPost={linkedBlogPost}
      nextRecommendedBundle={nextRecommendedBundle}
    />
  );
}

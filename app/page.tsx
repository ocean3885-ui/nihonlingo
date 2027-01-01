import { getDisplayLanguage } from '@/lib/auth/app-user';
import { countAuthUsers } from '@/lib/supabase/services/auth-users';
import { listBundles, listCategories } from '@/lib/supabase/services/bundles';
import HeroSection from '@/components/home/HeroSection';
import InteractiveLearningSection from '@/components/home/InteractiveLearningSection';
import LearningFlowSection from '@/components/home/LearningFlowSection';
import BundleCategoriesSection from '@/components/home/BundleCategoriesSection';
import LandingCtaSection from '@/components/home/LandingCtaSection';
import type { BundleCategoryRow, BundleRow } from './bundles/types';

export default async function HomePage() {
  const [lang, userCount, categories, bundles] = await Promise.all([
    getDisplayLanguage(),
    countAuthUsers(),
    listCategories(),
    listBundles({ publishedOnly: true, limit: 24 }),
  ]);

  return (
    <div className="-my-4 sm:-my-8 w-screen ml-[calc(50%-50vw)] bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk transition-colors duration-300">
      <HeroSection
        userCount={userCount}
        bundleCount={bundles.length}
        categoryCount={categories.length}
        lang={lang}
      />
      <InteractiveLearningSection lang={lang} />
      <LearningFlowSection lang={lang} />
      <BundleCategoriesSection
        categories={categories as BundleCategoryRow[]}
        bundles={bundles as BundleRow[]}
        lang={lang}
      />
      <LandingCtaSection lang={lang} />
    </div>
  );
}

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, CheckCircle2, Clock3, Headphones, RotateCcw, ShieldCheck, Volume2 } from 'lucide-react';
import { getPublicUrl } from '@/lib/utils';
import { AnonymousLessonPreview } from './AnonymousLessonPreview';
import { GoalCard, MiniListCard, ProgressChartCard } from './ProgressCards';
import { StreakCard } from './StreakCard';
import { learningCycleSteps } from './learn-page-data';

type DisplayLanguage = 'ko' | 'en';

const anonymousCopy = {
  ko: {
    hero: {
      eyebrow: 'NihonLingo 학습 시작',
      title: (
        <>
          일상 속 문장으로
          <br />
          자연스럽게 익히는 일본어
        </>
      ),
      description: '짧은 레슨, 실제 대화, 스마트 복습으로 일본어를 자연스럽게 익혀보세요.',
      cta: '번들 둘러보기',
      highlights: ['후리가나 지원', '원어민 음성', '스마트 복습'],
      imageAlt: '따뜻한 아침 햇살이 드는 도쿄 카페 풍경',
      phraseMeaning: '좋은 아침!',
    },
    cycle: {
      title: 'NihonLingo로 학습하는 방법',
      description: '학습, 연습, 복습이 자연스럽게 이어지는 간단한 흐름입니다.',
      steps: [
        { title: '1. 읽고 듣기', desc: '실제 대화와 이야기를 맥락 속에서 익혀요.' },
        { title: '2. 연습하기', desc: '퀴즈로 이해한 내용을 바로 적용해요.' },
        { title: '3. 복습하기', desc: '스마트 복습으로 기억을 다시 끌어올려요.' },
        { title: '4. 성장하기', desc: '진행 상황을 보며 자신감을 쌓아가요.' },
      ],
    },
    progress: {
      eyebrow: '가입 후 예시',
      title: (
        <>
          가입하면 내 학습 진행이
          <br />
          이렇게 정리됩니다
        </>
      ),
      description: '아래 카드는 실제 계정 데이터가 아닌 예시입니다. 학습을 시작하면 오늘의 목표, 연속 학습, 복습 단어, 주간 흐름이 내 기록으로 채워집니다.',
      dashboardTitle: '샘플 학습 대시보드',
      sampleBadge: '예시 데이터',
      cta: '학습 기록 시작하기',
      items: ['오늘 목표 달성률', '연속 학습 기록', '최근 학습 단어', '학습 추이 요약'],
    },
    cta: {
      eyebrow: '시작할 준비가 되셨나요?',
      title: (
        <>
          오늘 첫 번째 일본어 번들을
          <br />
          바로 시작해 보세요
        </>
      ),
      description: '짧은 레슨, 스마트 복습, 그리고 실제 성장을 경험해보세요. 첫 걸음부터 함께할게요.',
      button: '학습 시작하기',
      note: '계정을 만들면 학습 진행이 자동으로 저장됩니다.',
      benefits: ['무료로 시작', '언제든 연습', '몇 분 만에 시작'],
      imageAlt: '일본어 학습을 시작하라고 안내하는 NihonLingo 일러스트',
    },
  },
  en: {
    hero: {
      eyebrow: 'Learn with NihonLingo',
      title: (
        <>
          Learn Japanese,
          <br />
          the natural everyday way.
        </>
      ),
      description: 'Short lessons, real conversations, and smart review help you learn and remember.',
      cta: 'Explore Bundles',
      highlights: ['Furigana support', 'Native audio', 'Smart review'],
      imageAlt: 'A calm morning Tokyo cafe scene',
      phraseMeaning: 'Good morning!',
    },
    cycle: {
      title: 'How You Learn with NihonLingo',
      description: 'Learn, practice, and review in a simple cycle that sticks.',
      steps: learningCycleSteps.map((step) => ({ title: step.title, desc: step.desc })),
    },
    progress: {
      eyebrow: 'After sign-up preview',
      title: (
        <>
          See how your progress
          <br />
          will be tracked
        </>
      ),
      description: 'These cards use sample data. Once you start learning, your daily goal, streak, review words, and weekly rhythm will fill in with your own activity.',
      dashboardTitle: 'Sample Progress Dashboard',
      sampleBadge: 'Sample data',
      cta: 'Start for free',
      items: ['Daily goal progress', 'Study streaks', 'Recently learned words', 'Progress snapshot'],
    },
    cta: {
      eyebrow: 'Ready to start?',
      title: (
        <>
          Start your first
          <br />
          Japanese bundle today.
        </>
      ),
      description: "Short lessons, smart review, and real progress. We'll be with you every step of the way.",
      button: 'Start Learning',
      note: 'Create your account and keep your progress synced.',
      benefits: ['Free to start', 'Practice anytime', 'Start in minutes'],
      imageAlt: 'NihonLingo illustration inviting learners to start Japanese lessons',
    },
  },
};

export function AnonymousLearnPage({ language = 'ko' }: { language?: DisplayLanguage }) {
  return (
    <div className="-my-4 sm:-my-8 w-screen ml-[calc(50%-50vw)] min-h-[calc(100vh-5rem)] bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk transition-colors duration-300">
      <div className="mx-auto max-w-[1240px] space-y-6 px-5 sm:px-8 lg:px-16 py-8 sm:py-10">
        <AnonymousHeroSection language={language} />
        <AnonymousLessonPreview language={language} />
        <LearningCycleSection language={language} />
        <ProgressPreviewSection language={language} />
        <StartCtaSection language={language} />
      </div>
    </div>
  );
}

function AnonymousHeroSection({ language }: { language: DisplayLanguage }) {
  const t = anonymousCopy[language].hero;
  const featureIcons = [Check, Headphones, RotateCcw];

  return (
    <section className="grid min-h-[320px] gap-6 overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface dark:border-editorial-darkBorder dark:bg-editorial-darkSurface lg:grid-cols-[1fr_1fr]">
      <div className="flex flex-col justify-center px-6 py-8 sm:px-8 lg:px-10">
        <p className="mb-3 inline-flex self-start rounded-full bg-editorial-secondaryBg px-3 py-1 font-sans text-xs font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
          {t.eyebrow}
        </p>
        <h1 className="font-editorial text-3xl font-semibold leading-tight tracking-tight text-editorial-ink dark:text-editorial-darkInk sm:text-4xl lg:text-[42px] break-keep">
          {t.title}
        </h1>
        <p className="mt-4 max-w-md font-sans text-sm sm:text-base leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
          {t.description}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link
            href="/bundles"
            className="inline-flex items-center gap-2 rounded-full bg-editorial-primary px-6 py-3 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
          >
            {t.cta}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-sans text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
          {t.highlights.map((label, idx) => {
            const Icon = featureIcons[idx] ?? Check;
            return (
              <span key={label} className="inline-flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
                <span>{label}</span>
              </span>
            );
          })}
        </div>
      </div>

      <div className="relative min-h-[260px] overflow-hidden bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh">
        <Image
          src="/images/tokyo-morning-cafe.jpg"
          alt={t.imageAlt}
          fill
          priority
          className="object-cover"
          sizes="(max-width: 1024px) 100vw, 50vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-editorial-surface/85 via-editorial-surface/10 to-transparent dark:from-editorial-darkSurface/90 dark:via-editorial-darkSurface/20" />
        <div className="absolute left-6 top-8 sm:left-8 sm:top-12 w-56 rounded-lg border border-editorial-border bg-editorial-surface/95 p-4 shadow-lg dark:border-editorial-darkBorder dark:bg-editorial-darkSurface/95">
          <div className="mb-2 flex items-center justify-between gap-2">
            <strong className="font-editorial font-jp text-base font-semibold text-editorial-ink dark:text-editorial-darkInk">
              おはようございます！
            </strong>
            <Volume2 className="h-4 w-4 shrink-0 text-editorial-primary dark:text-editorial-darkPrimary" />
          </div>
          <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.phraseMeaning}</p>
          <div className="mt-4 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk">
              <Check className="h-3.5 w-3.5" />
            </span>
            <span className="h-1.5 flex-1 rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh" />
            <span className="h-1.5 flex-1 rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh" />
            <span className="h-1.5 flex-1 rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh" />
          </div>
        </div>
      </div>
    </section>
  );
}

function LearningCycleSection({ language }: { language: DisplayLanguage }) {
  const t = anonymousCopy[language].cycle;

  return (
    <section className="rounded-lg border border-editorial-border bg-editorial-surface px-5 py-7 text-center dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:px-8">
      <h2 className="font-editorial text-2xl sm:text-[28px] font-semibold text-editorial-ink dark:text-editorial-darkInk break-keep">
        {t.title}
      </h2>
      <p className="mt-1.5 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
        {t.description}
      </p>
      <div className="mt-7 grid gap-5 sm:grid-cols-2 md:grid-cols-4">
        {learningCycleSteps.map((step, index) => (
          <div key={step.title} className="flex flex-col items-center">
            <div className={`mb-3 flex h-14 w-14 items-center justify-center rounded-full ${step.bg}`}>
              <step.icon className="h-6 w-6 text-editorial-primary dark:text-editorial-darkPrimary" />
            </div>
            <h3 className="font-editorial text-base font-semibold text-editorial-ink dark:text-editorial-darkInk break-keep">
              {t.steps[index]?.title || step.title}
            </h3>
            <p className="mt-1.5 max-w-48 font-sans text-xs sm:text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
              {t.steps[index]?.desc || step.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProgressPreviewSection({ language }: { language: DisplayLanguage }) {
  const t = anonymousCopy[language].progress;

  return (
    <section className="grid gap-6 rounded-lg border border-editorial-border bg-editorial-surfaceLow p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow lg:grid-cols-[0.55fr_1fr] lg:p-7">
      <div className="flex flex-col justify-center">
        <p className="mb-2.5 inline-flex self-start rounded-full bg-editorial-tertiaryBg px-3 py-1 font-sans text-xs font-semibold text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk">
          {t.eyebrow}
        </p>
        <h2 className="font-editorial text-2xl sm:text-[28px] font-semibold leading-snug text-editorial-ink dark:text-editorial-darkInk break-keep">
          {t.title}
        </h2>
        <p className="mt-3 font-sans text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
          {t.description}
        </p>
        <ul className="mt-5 space-y-2.5 font-sans text-sm text-editorial-ink dark:text-editorial-darkInk">
          {t.items.map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-editorial-primary dark:text-editorial-darkPrimary" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <Link
          href="/auth/login?redirectTo=/learn"
          className="mt-6 inline-flex self-start items-center gap-2 rounded-full bg-editorial-primary px-6 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
        >
          {t.cta}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="rounded-lg border border-editorial-border bg-editorial-bg/70 p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkBg/50">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {t.dashboardTitle}
          </h3>
          <span className="rounded-full bg-editorial-secondaryBg px-3 py-0.5 font-sans text-xs font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
            {t.sampleBadge}
          </span>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <StreakCard language={language} />
          <GoalCard language={language} />
          <MiniListCard language={language} />
          <ProgressChartCard language={language} />
        </div>
      </div>
    </section>
  );
}

function StartCtaSection({ language }: { language: DisplayLanguage }) {
  const t = anonymousCopy[language].cta;
  const ctaImageUrl = getPublicUrl('assets/characters/learn_cta_img.webp');
  const ctaImageSrc = ctaImageUrl?.startsWith('http')
    ? ctaImageUrl
    : '/images/heroimg_port.jpg';
  const benefitIcons = [CheckCircle2, ShieldCheck, Clock3];

  return (
    <section className="relative grid overflow-hidden rounded-lg border border-editorial-border bg-editorial-surfaceLow dark:border-editorial-darkBorder dark:bg-editorial-darkSurface lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.75fr)]">
      <div className="order-2 flex flex-col justify-center px-6 py-7 sm:px-8 lg:order-1 lg:px-10 lg:py-9">
        <p className="font-sans text-xs font-semibold text-editorial-primary dark:text-editorial-darkPrimary">
          {t.eyebrow}
        </p>

        <h2 className="mt-2.5 max-w-xl font-editorial text-2xl font-semibold leading-snug text-editorial-ink dark:text-editorial-darkInk sm:text-3xl lg:text-[34px] break-keep">
          {t.title}
        </h2>

        <p className="mt-3 max-w-xl font-sans text-sm sm:text-base leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
          {t.description}
        </p>

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2.5 font-sans text-xs sm:text-sm font-medium text-editorial-ink dark:text-editorial-darkInk">
          {t.benefits.map((benefit, index) => {
            const BenefitIcon = benefitIcons[index] ?? CheckCircle2;
            return (
              <span key={benefit} className="inline-flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
                  <BenefitIcon className="h-3.5 w-3.5" />
                </span>
                <span>{benefit}</span>
              </span>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link
            href="/bundles"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-editorial-primary px-7 py-3 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
          >
            {t.button}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <span className="font-sans text-xs sm:text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            {t.note}
          </span>
        </div>
      </div>

      <div className="relative order-1 min-h-[200px] overflow-hidden sm:min-h-[240px] lg:order-2 lg:min-h-[300px]">
        <Image
          src={ctaImageSrc}
          alt={t.imageAlt}
          fill
          className="object-contain object-center px-12 pt-8 sm:px-20 sm:pt-10 lg:px-14 lg:py-8"
          sizes="(max-width: 1024px) 100vw, 44vw"
        />
      </div>
    </section>
  );
}

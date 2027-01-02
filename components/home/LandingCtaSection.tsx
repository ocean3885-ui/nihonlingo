import Link from 'next/link';
import { Check } from 'lucide-react';
import { CharacterAsset } from '@/components/assets';

interface LandingCtaSectionProps {
  lang?: 'ko' | 'en';
}

const translations = {
  ko: {
    title: '지금 바로 첫 문장을 말해 보세요',
    description: '회원가입 없이 3분 체험 레슨으로 일본어 감각을 깨울 수 있습니다.',
    cta: '무료로 첫 레슨 시작하기',
    features: ['무료로 바로 시작', '후리가나·음성 지원', '학습 기록 자동 저장'],
  },
  en: {
    title: 'Speak your very first sentence today',
    description: 'Wake up your Japanese intuition with a 3-minute trial lesson, no sign-up needed.',
    cta: 'Start First Lesson Free',
    features: ['Free to start', 'Furigana & audio support', 'Auto-saved progress'],
  },
};

export default function LandingCtaSection({ lang = 'ko' }: LandingCtaSectionProps) {
  const t = translations[lang];

  return (
    <section
      id="cta"
      className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 pb-12 sm:pb-14"
    >
      <div className="p-6 sm:p-8 rounded-lg bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
          <CharacterAsset
            name="nikoWelcome"
            alt=""
            size={112}
            unoptimized
            className="!h-20 !w-20 sm:!h-24 sm:!w-24 md:!h-28 md:!w-28 rounded-full bg-editorial-surface dark:bg-editorial-darkSurfaceHigh/80 border border-editorial-border/70 dark:border-editorial-darkBorder p-2"
          />
          <div className="flex flex-col gap-2">
            <h2 className="font-editorial text-2xl sm:text-3xl lg:text-[32px] lg:leading-[42px] font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk break-keep">
              {t.title}
            </h2>
            <p className="text-sm sm:text-base text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
              {t.description}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {t.features.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <Link
          href="/learn"
          className="inline-flex items-center justify-center px-7 py-3.5 rounded-full bg-editorial-primary hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90 text-white text-sm font-semibold shrink-0 transition-all active:scale-95"
        >
          {t.cta}
        </Link>
      </div>
    </section>
  );
}

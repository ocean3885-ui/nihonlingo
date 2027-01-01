'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Instagram, Youtube, Mail } from 'lucide-react';

interface Props {
  language?: 'ko' | 'en';
}

const translations = {
  ko: {
    tagline: '가장 아늑한 일본어 학습.',
    description: '짧은 레슨, 따뜻한 이야기, 생생한 표현.',
    learn: 'LEARN',
    learnHome: 'Learn Home',
    bundles: 'Bundles',
    progress: 'Progress',
    review: 'Review',
    practice: 'PRACTICE',
    flashcards: 'Flashcards',
    quickQuiz: 'Sentence Quiz',
    wordFill: 'Word Fill',
    wordScramble: 'Word Scramble',
    spelling: 'Spelling',
    resources: 'RESOURCES',
    helpCenter: 'Help Center',
    roadmap: 'Roadmap',
    feedback: 'Feedback',
    contact: 'Contact',
    about: 'ABOUT',
    aboutNihonLingo: 'About NihonLingo',
    ourStory: 'Our Story',
    blog: 'Blog',
    terms: 'Terms',
    refund: 'Refund Policy',
    privacy: 'Privacy',
    cookie: 'Cookie',
    help: 'Help',
    company: 'langbridge',
    businessNumber: '264-34-01855',
    email: 'pheebok6256@gmail.com',
    representative: 'Park Heebok',
    address: '39 Samdeok-ro, Sasang-gu, Republic of Korea',
  },
  en: {
    tagline: 'Learn Japanese, the cozy way.',
    description: 'Small lessons, warm stories, real expressions.',
    learn: 'LEARN',
    learnHome: 'Learn Home',
    bundles: 'Bundles',
    progress: 'Progress',
    review: 'Review',
    practice: 'PRACTICE',
    flashcards: 'Flashcards',
    quickQuiz: 'Sentence Quiz',
    wordFill: 'Word Fill',
    wordScramble: 'Word Scramble',
    spelling: 'Spelling',
    resources: 'RESOURCES',
    helpCenter: 'Help Center',
    roadmap: 'Roadmap',
    feedback: 'Feedback',
    contact: 'Contact',
    about: 'ABOUT',
    aboutNihonLingo: 'About NihonLingo',
    ourStory: 'Our Story',
    blog: 'Blog',
    terms: 'Terms',
    refund: 'Refund Policy',
    privacy: 'Privacy',
    cookie: 'Cookie',
    help: 'Help',
    company: 'langbridge',
    businessNumber: '264-34-01855',
    email: 'pheebok6256@gmail.com',
    representative: 'Park Heebok',
    address: '39 Samdeok-ro, Sasang-gu, Republic of Korea',
  }
};

export default function Footer({ language = 'ko' }: Props) {
  const t = translations[language];
  const pathname = usePathname();
  const year = new Date().getFullYear();

  // 관리자 페이지에서는 푸터를 표시하지 않음
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  return (
    <footer className="bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLowest text-editorial-ink dark:text-editorial-darkInk mt-auto border-t border-editorial-border dark:border-editorial-darkBorder overflow-x-hidden transition-colors duration-300">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 pt-12 pb-8">
        
        {/* 상단 레이아웃 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8">
          
          {/* 1. 브랜드 정보 컬럼 (lg:col-span-4) */}
          <div className="lg:col-span-4 space-y-6 flex flex-col justify-between h-full min-h-[140px] lg:border-r lg:border-editorial-border lg:dark:border-editorial-darkBorder lg:pr-8">
            <div className="space-y-4">
              {/* 로고 */}
              <Link href="/" className="flex items-center gap-2.5 active:scale-95 transition-transform group w-fit">
                <span className="w-8 h-8 rounded bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk flex items-center justify-center font-editorial text-base font-semibold leading-none transition-colors group-hover:bg-editorial-primaryHover dark:group-hover:opacity-90">
                  に
                </span>
                <span className="font-editorial text-2xl font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors">
                  NihonLingo
                </span>
              </Link>

              {/* 태그라인 & 설명 */}
              <div className="text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted font-medium">
                <p>{t.tagline}</p>
                <p className="opacity-90 font-normal">{t.description}</p>
              </div>
            </div>

            {/* 소셜 링크 */}
            <div className="flex items-center gap-3">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-editorial-surface dark:bg-editorial-darkSurface hover:border-editorial-primary dark:hover:border-editorial-darkPrimary flex items-center justify-center text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary dark:hover:text-editorial-darkPrimary transition-colors border border-editorial-border dark:border-editorial-darkBorder"
                aria-label="Instagram"
              >
                <Instagram size={17} />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-editorial-surface dark:bg-editorial-darkSurface hover:border-editorial-primary dark:hover:border-editorial-darkPrimary flex items-center justify-center text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary dark:hover:text-editorial-darkPrimary transition-colors border border-editorial-border dark:border-editorial-darkBorder"
                aria-label="YouTube"
              >
                <Youtube size={17} />
              </a>
              <a
                href="mailto:pheebok6256@gmail.com"
                className="w-9 h-9 rounded-full bg-editorial-surface dark:bg-editorial-darkSurface hover:border-editorial-primary dark:hover:border-editorial-darkPrimary flex items-center justify-center text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary dark:hover:text-editorial-darkPrimary transition-colors border border-editorial-border dark:border-editorial-darkBorder"
                aria-label="Email"
              >
                <Mail size={17} />
              </a>
            </div>
          </div>

          {/* 2. 네비게이션 메뉴 컬럼들 (lg:col-span-8) */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8 lg:gap-4 lg:pl-8 self-start">
            
            {/* LEARN */}
            <div className="space-y-4">
              <h3 className="font-mono text-xs font-semibold tracking-wider text-editorial-ink dark:text-editorial-darkInk uppercase border-b border-editorial-border dark:border-editorial-darkBorder pb-2 w-fit">
                {t.learn}
              </h3>
              <ul className="space-y-2 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <li><Link href="/learn" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.learnHome}</Link></li>
                <li><Link href="/bundles" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.bundles}</Link></li>
                <li><Link href="#" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.progress}</Link></li>
                <li><Link href="#" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.review}</Link></li>
              </ul>
            </div>

            {/* PRACTICE */}
            <div className="space-y-4">
              <h3 className="font-mono text-xs font-semibold tracking-wider text-editorial-ink dark:text-editorial-darkInk uppercase border-b border-editorial-border dark:border-editorial-darkBorder pb-2 w-fit">
                {t.practice}
              </h3>
              <ul className="space-y-2 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <li><Link href="/practice#flashcards" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.flashcards}</Link></li>
                <li><Link href="/practice#quiz" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.quickQuiz}</Link></li>
                <li><Link href="/practice#scramble" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.wordScramble}</Link></li>
                <li><Link href="/practice#wordfill" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.wordFill}</Link></li>
                <li><Link href="/practice#spelling" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.spelling}</Link></li>
              </ul>
            </div>

            {/* RESOURCES */}
            <div className="space-y-4">
              <h3 className="font-mono text-xs font-semibold tracking-wider text-editorial-ink dark:text-editorial-darkInk uppercase border-b border-editorial-border dark:border-editorial-darkBorder pb-2 w-fit">
                {t.resources}
              </h3>
              <ul className="space-y-2 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <li><Link href="/help" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.helpCenter}</Link></li>
                <li><Link href="/roadmap" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.roadmap}</Link></li>
                <li><Link href="/feedback" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.feedback}</Link></li>
                <li><Link href="/contact" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.contact}</Link></li>
              </ul>
            </div>

            {/* ABOUT */}
            <div className="space-y-4">
              <h3 className="font-mono text-xs font-semibold tracking-wider text-editorial-ink dark:text-editorial-darkInk uppercase border-b border-editorial-border dark:border-editorial-darkBorder pb-2 w-fit">
                {t.about}
              </h3>
              <ul className="space-y-2 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <li><Link href="/about" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.aboutNihonLingo}</Link></li>
                <li><Link href="/about#mission" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.ourStory}</Link></li>
                <li><Link href="/blog" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.blog}</Link></li>
              </ul>
            </div>

          </div>

        </div>

        {/* 하단 바 */}
        <div className="mt-8 pt-6 border-t border-editorial-border dark:border-editorial-darkBorder flex flex-col sm:flex-row gap-4 justify-between items-center text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
          <div className="flex flex-col items-center sm:items-start gap-1.5">
            <p className="font-medium">&copy; {year} NihonLingo. All rights reserved.</p>
            <div className="flex flex-col items-center sm:items-start md:flex-row md:flex-wrap md:items-center gap-x-2 gap-y-1 opacity-75">
              <span>{t.company}</span>
              <span className="hidden md:inline opacity-40" aria-hidden="true">&middot;</span>
              <span>{t.businessNumber}</span>
              <span className="hidden md:inline opacity-40" aria-hidden="true">&middot;</span>
              <a href="mailto:pheebok6256@gmail.com" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline transition-colors">{t.email}</a>
              <span className="hidden md:inline opacity-40" aria-hidden="true">&middot;</span>
              <span>{t.representative}</span>
              <span className="hidden md:inline opacity-40" aria-hidden="true">&middot;</span>
              <span>{t.address}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            <Link href="/terms" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline">{t.terms}</Link>
            <span className="mx-2 opacity-40">&middot;</span>
            <Link href="/refund-policy" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline">{t.refund}</Link>
            <span className="mx-2 opacity-40">&middot;</span>
            <Link href="/privacy-policy" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline">{t.privacy}</Link>
            <span className="mx-2 opacity-40">&middot;</span>
            <Link href="/privacy-policy#cookies" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline">{t.cookie}</Link>
            <span className="mx-2 opacity-40">&middot;</span>
            <Link href="/help" className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:underline">{t.help}</Link>
          </div>
        </div>

      </div>
    </footer>
  );
}

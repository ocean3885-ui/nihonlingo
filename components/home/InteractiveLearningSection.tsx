'use client';

import { useState } from 'react';
import { CheckCircle2, Volume2 } from 'lucide-react';

interface InteractiveLearningSectionProps {
  lang?: 'ko' | 'en';
}

type WordKey = 'kesa' | 'kaigi';

const wordEntries: Record<
  WordKey,
  {
    word: string;
    jlpt: string;
    ko: string;
    en: string;
  }
> = {
  kesa: {
    word: '今朝 (けさ)',
    jlpt: 'N5',
    ko: '명사 · 오늘 아침 · 今朝は寒い (오늘 아침은 춥다)',
    en: 'Noun · this morning · 今朝は寒い (This morning is cold)',
  },
  kaigi: {
    word: '会議 (かいぎ)',
    jlpt: 'N4',
    ko: '명사 · 회의, 미팅 · 会議に出る (회의에 참석하다)',
    en: 'Noun · meeting · 会議に出る (to attend a meeting)',
  },
};

const fillOptions = [
  { id: 'omoshiroi', label: 'おもしろい', isCorrect: true },
  { id: 'oishii', label: 'おいしい', isCorrect: false },
  { id: 'isogashii', label: 'いそがしい', isCorrect: false },
];

const translations = {
  ko: {
    badge: '4가지 실전 학습 모드',
    title: '지루할 틈 없는 참여형 일본어 트레이닝',
    subtitle: '문장 배열부터 빈칸 채우기, 플래시카드, 그리고 단어 탭 즉시 조회까지.',
    card1Title: '1. 단어 시트 & 후리가나 리더',
    card1Badge: '탭하여 조회',
    card1Translation: '오늘 아침에는 회의가 있습니다.',
    card2Title: '2. 문장 배열 퀴즈',
    card2Badge: '어절 블록',
    card2Prompt: '“내일 도쿄역에서 친구를 만납니다.”',
    card2Complete: '정확한 어순이에요!',
    card2Hint: '아래 동사 블록을 눌러 문장을 완성하세요',
    card3Title: '3. 문장 빈칸 채우기',
    card3Badge: '문맥 퀴즈',
    card3Correct: '정답! “이 책은 정말 재미있습니다.”',
    card3Wrong: '힌트: 책(本)을 꾸미는 자연스러운 형용사를 골라 보세요.',
    card4Title: '4. 단어 플래시카드 & 가나 철자',
    card4Badge: 'N4 필수',
    card4Sub: '히라가나 철자 조합',
    card4Meaning: '= 여행',
    card4Example: 'よい旅行を！ (즐거운 여행 되세요!)',
    card4Hint: '가나 타일을 눌러 발음과 예문을 확인하세요',
  },
  en: {
    badge: '4 Interactive Modes',
    title: 'Hands-on Japanese Training You Will Enjoy',
    subtitle:
      'From sentence building and fill-in-the-blank to flashcards and instant word inspection.',
    card1Title: '1. Word Sheet & Furigana Reader',
    card1Badge: 'Tap to inspect',
    card1Translation: 'I have a meeting this morning.',
    card2Title: '2. Sentence Builder Quiz',
    card2Badge: 'Chunk blocks',
    card2Prompt: '“I will meet a friend at Tokyo Station tomorrow.”',
    card2Complete: 'Perfect word order!',
    card2Hint: 'Tap the verb block below to finish the sentence',
    card3Title: '3. Fill in the Blank',
    card3Badge: 'Context quiz',
    card3Correct: 'Correct! “This book is very interesting.”',
    card3Wrong: 'Hint: Choose the adjective that naturally describes a book (本).',
    card4Title: '4. Flashcard & Kana Spelling',
    card4Badge: 'N4 Core',
    card4Sub: 'Hiragana tile builder',
    card4Meaning: '= Trip',
    card4Example: 'よい旅行を！ (Have a great trip!)',
    card4Hint: 'Tap the kana tiles to reveal the example phrase',
  },
};

export default function InteractiveLearningSection({
  lang = 'ko',
}: InteractiveLearningSectionProps) {
  const t = translations[lang];
  const [selectedWord, setSelectedWord] = useState<WordKey>('kaigi');
  const [isVerbPlaced, setIsVerbPlaced] = useState(false);
  const [selectedFill, setSelectedFill] = useState<string>('omoshiroi');
  const [showCardExample, setShowCardExample] = useState(false);

  const activeWord = wordEntries[selectedWord];
  const activeFill = fillOptions.find((option) => option.id === selectedFill) ?? fillOptions[0];

  return (
    <section
      id="showcase"
      className="bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border-y border-editorial-border dark:border-editorial-darkBorder transition-colors duration-300"
    >
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 py-16 sm:py-20">
        <div className="flex flex-col items-center text-center gap-3 mb-10 sm:mb-12">
          <span className="px-3.5 py-1 rounded-full bg-editorial-tertiaryBg dark:bg-editorial-darkTertiaryBg text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk font-mono text-xs font-medium">
            {t.badge}
          </span>
          <h2 className="font-editorial text-2xl sm:text-3xl lg:text-[36px] lg:leading-[46px] font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk break-keep text-balance">
            {t.title}
          </h2>
          <p className="text-base sm:text-[17px] text-editorial-inkMuted dark:text-editorial-darkInkMuted max-w-[620px] break-keep">
            {t.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* 1. Word Sheet & Furigana Reader */}
          <article className="p-6 sm:p-8 rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-editorial text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                {t.card1Title}
              </h3>
              <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk font-mono text-[11px] font-medium">
                {t.card1Badge}
              </span>
            </div>

            <div className="p-5 sm:p-6 rounded-lg bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh flex flex-col gap-2">
              <div className="font-jp text-2xl sm:text-[30px] leading-[1.6] text-editorial-ink dark:text-editorial-darkInk [&_rt]:text-[0.52em] [&_rt]:font-medium">
                <button
                  type="button"
                  onClick={() => setSelectedWord('kesa')}
                  className={`px-1 rounded transition-colors ${
                    selectedWord === 'kesa'
                      ? 'bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk'
                      : 'hover:bg-editorial-secondaryBg/60 dark:hover:bg-editorial-darkSecondaryBg/50'
                  }`}
                >
                  <ruby>
                    今朝<rt>けさ</rt>
                  </ruby>
                </button>
                は
                <button
                  type="button"
                  onClick={() => setSelectedWord('kaigi')}
                  className={`px-1 rounded transition-colors ${
                    selectedWord === 'kaigi'
                      ? 'bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk'
                      : 'hover:bg-editorial-secondaryBg/60 dark:hover:bg-editorial-darkSecondaryBg/50'
                  }`}
                >
                  <ruby>
                    会議<rt>かいぎ</rt>
                  </ruby>
                </button>
                があります。
              </div>
              <span className="text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {t.card1Translation}
              </span>
            </div>

            <div className="p-4 rounded border border-editorial-border dark:border-editorial-darkBorder bg-editorial-tertiaryBg/50 dark:bg-editorial-darkTertiaryBg/40 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-editorial font-jp text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                    {activeWord.word}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-editorial-primary/10 dark:bg-editorial-darkPrimary/20 text-editorial-primary dark:text-editorial-darkPrimary font-mono text-xs font-medium">
                    {activeWord.jlpt}
                  </span>
                </div>
                <span className="text-xs sm:text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
                  {activeWord[lang]}
                </span>
              </div>
              <Volume2 className="w-5 h-5 shrink-0 text-editorial-primary dark:text-editorial-darkPrimary" />
            </div>
          </article>

          {/* 2. Sentence Ordering Quiz */}
          <article className="p-6 sm:p-8 rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-editorial text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                {t.card2Title}
              </h3>
              <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-editorial-tertiaryBg dark:bg-editorial-darkTertiaryBg text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk font-mono text-[11px] font-medium">
                {t.card2Badge}
              </span>
            </div>

            <p className="text-sm sm:text-[15px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {t.card2Prompt}
            </p>

            <div className="p-4 sm:p-5 rounded-lg bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border-2 border-dashed border-editorial-border dark:border-editorial-darkBorder flex flex-wrap gap-2 min-h-[76px] items-center">
              <span className="px-3.5 py-1.5 rounded bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder border-b-2 font-jp text-sm sm:text-[15px] font-semibold text-editorial-ink dark:text-editorial-darkInk [&_rt]:text-[0.6em] [&_rt]:font-medium">
                <ruby>
                  明日<rt>あした</rt>
                </ruby>
              </span>
              <span className="px-3.5 py-1.5 rounded bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder border-b-2 font-jp text-sm sm:text-[15px] font-semibold text-editorial-ink dark:text-editorial-darkInk [&_rt]:text-[0.6em] [&_rt]:font-medium">
                <ruby>
                  東京駅<rt>とうきょうえき</rt>
                </ruby>
                で
              </span>
              <span className="px-3.5 py-1.5 rounded bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder border-b-2 font-jp text-sm sm:text-[15px] font-semibold text-editorial-ink dark:text-editorial-darkInk [&_rt]:text-[0.6em] [&_rt]:font-medium">
                <ruby>
                  友達<rt>ともだち</rt>
                </ruby>
                に
              </span>
              {isVerbPlaced && (
                <button
                  type="button"
                  onClick={() => setIsVerbPlaced(false)}
                  className="px-3.5 py-1.5 rounded bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk font-jp text-sm sm:text-[15px] font-semibold transition-all active:scale-95 [&_rt]:text-[0.6em] [&_rt]:font-medium"
                >
                  <ruby>
                    会<rt>あ</rt>
                  </ruby>
                  います
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {!isVerbPlaced ? (
                <button
                  type="button"
                  onClick={() => setIsVerbPlaced(true)}
                  className="px-3.5 py-1.5 rounded bg-editorial-primary/10 dark:bg-editorial-darkPrimary/15 text-editorial-primary dark:text-editorial-darkPrimary border border-editorial-primary/30 dark:border-editorial-darkPrimary/40 font-jp text-sm sm:text-[15px] font-semibold transition-all hover:bg-editorial-primary/20 active:scale-95 [&_rt]:text-[0.6em] [&_rt]:font-medium"
                >
                  <ruby>
                    会<rt>あ</rt>
                  </ruby>
                  います
                </button>
              ) : (
                <span className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-mono">
                  4 / 4
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isVerbPlaced
                    ? 'text-editorial-success dark:text-emerald-300'
                    : 'text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{isVerbPlaced ? t.card2Complete : t.card2Hint}</span>
              </span>
            </div>
          </article>

          {/* 3. Fill in the Blank */}
          <article className="p-6 sm:p-8 rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-editorial text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                {t.card3Title}
              </h3>
              <span className="shrink-0 font-mono text-[11px] font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {t.card3Badge}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <p className="font-jp text-lg sm:text-xl leading-relaxed text-editorial-ink dark:text-editorial-darkInk [&_rt]:text-[0.58em] [&_rt]:font-medium">
                この
                <ruby>
                  本<rt>ほん</rt>
                </ruby>
                はとても（{' '}
                <span
                  className={`inline-block px-3 py-0.5 rounded font-semibold ${
                    activeFill.isCorrect
                      ? 'bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk'
                      : 'bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                  }`}
                >
                  {activeFill.label}
                </span>{' '}
                ）です。
              </p>
              <p
                className={`text-xs font-medium ${
                  activeFill.isCorrect
                    ? 'text-editorial-success dark:text-emerald-300'
                    : 'text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                }`}
              >
                {activeFill.isCorrect ? t.card3Correct : t.card3Wrong}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {fillOptions.map((option) => {
                const isActive = option.id === selectedFill;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedFill(option.id)}
                    className={`py-2.5 px-2 rounded font-jp text-xs sm:text-[15px] font-semibold transition-all active:scale-95 ${
                      isActive
                        ? 'bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk'
                        : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder text-editorial-ink dark:text-editorial-darkInk hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </article>

          {/* 4. Flashcard & Kana Spelling */}
          <article className="p-6 sm:p-8 rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-editorial text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                {t.card4Title}
              </h3>
              <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk font-mono text-[11px] font-medium">
                {t.card4Badge}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowCardExample((prev) => !prev)}
              className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-lg bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh hover:bg-editorial-surfaceMid/70 dark:hover:bg-editorial-darkSurfaceHigh/80 transition-colors"
            >
              <div className="flex flex-col gap-1">
                <span className="font-editorial font-jp text-3xl sm:text-[34px] font-semibold text-editorial-ink dark:text-editorial-darkInk">
                  旅行
                </span>
                <span className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  {showCardExample ? t.card4Example : t.card4Sub}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-3 py-1.5 rounded bg-editorial-surface dark:bg-editorial-darkSurface border-b-2 border-editorial-primary dark:border-editorial-darkPrimary font-jp text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                  りょ
                </span>
                <span className="px-3 py-1.5 rounded bg-editorial-surface dark:bg-editorial-darkSurface border-b-2 border-editorial-primary dark:border-editorial-darkPrimary font-jp text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                  こう
                </span>
                <span className="text-sm sm:text-[15px] text-editorial-primary dark:text-editorial-darkPrimary font-bold pl-1">
                  {t.card4Meaning}
                </span>
              </div>
            </button>

            <p className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {t.card4Hint}
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}

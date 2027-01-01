import { BookOpen, Check, Headphones, Star } from 'lucide-react';
import type { HomeBundleLearning } from '@/lib/practice/bundle-home';

type Language = 'ko' | 'en';
export function getHomeLearningActionLabel(action: HomeBundleLearning['action'], language: Language) {
  const labels = language === 'ko'
    ? {
        quiz: '문장 퀴즈 풀기',
        scramble: '단어 배열 풀기',
        wordfill: '빈칸 채우기',
        words: '단어 연습',
        'continue-listening': '이어서 듣기',
        'start-listening': '듣기 시작',
        details: '상세 보기',
      }
    : {
        quiz: 'Practice Quiz',
        scramble: 'Word Scramble',
        wordfill: 'Word Fill',
        words: 'Practice words',
        'continue-listening': 'Continue listening',
        'start-listening': 'Start listening',
        details: 'View details',
      };
  return labels[action];
}

export function BundleLearningMetrics({ learning, language }: { learning: HomeBundleLearning; language: Language }) {
  const ko = language === 'ko';
  const status = learning.isCompleted ? (ko ? '전체 완료' : 'Fully completed')
    : learning.sentenceCompleted ? (ko ? '문장 완료' : 'Sentences complete')
    : learning.wordCompleted ? (ko ? '단어 완료' : 'Words complete') : null;
  return (
    <div className="mt-2.5 space-y-1.5">
      {status && (
        <span className="inline-flex items-center gap-1 rounded-full bg-editorial-success/15 px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-success dark:bg-editorial-success/25 dark:text-emerald-200">
          <Check className="h-3 w-3" />
          {status}
        </span>
      )}
      <div className="flex flex-wrap gap-x-3 gap-y-1 font-sans text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted tabular-nums">
        {learning.maxStars > 0 && (
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
            {ko ? `문장 스타 ${learning.earnedStars}/${learning.maxStars}` : `Sentence stars ${learning.earnedStars}/${learning.maxStars}`}
          </span>
        )}
        {learning.totalWords > 0 && (
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
            {ko ? `단어 완료 ${learning.completedWords}/${learning.totalWords}` : `Words complete ${learning.completedWords}/${learning.totalWords}`}
          </span>
        )}
        {learning.sentenceCount > 0 && (
          <span className="inline-flex items-center gap-1">
            <Headphones className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
            {ko ? `누적 청취 ${learning.totalPlays}회` : `${learning.totalPlays} plays`}
          </span>
        )}
      </div>
      {learning.knownWords > 0 && (
        <p className="font-sans text-xs text-editorial-inkMuted/85 dark:text-editorial-darkInkMuted/85">
          {ko ? `이전에 학습한 단어 ${learning.knownWords}개 포함` : `Includes ${learning.knownWords} previously studied words`}
        </p>
      )}
    </div>
  );
}

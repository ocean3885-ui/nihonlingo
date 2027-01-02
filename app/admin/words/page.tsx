import { redirect } from 'next/navigation';
import { getAppUserFromServer, getDisplayLanguage } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import { listLanguages } from '@/lib/supabase/services/languages';
import { getAdminDraft } from '@/lib/supabase/services/admin-drafts';
import { listWords } from '@/lib/supabase/services/words';
import {
  AUTO_VERIFY_PROMPT_DRAFT_TYPE,
  buildAutoVerifySessionDraftType,
} from '@/lib/words/auto-verify';
import type { SavedAutoVerifySession } from './hooks/useAutoVerification';
import WordsManager from './WordsManager';
import type { Language, Word } from './words.types';
import AdminSidebar from '../AdminSidebar';

export default async function WordsPage() {
  // 인증 확인
  const user = await getAppUserFromServer();
  const lang = await getDisplayLanguage();
  
  if (!user) {
    redirect('/auth/login?redirectTo=/admin/words');
  }
  
  // 운영자 확인
  const isAdminUser = await isSuperAdmin({ userId: user.id, email: user.email ?? null });
  
  if (!isAdminUser) {
    redirect('/');
  }
  
  const [sbLanguages, sbWords, promptDraft, sessionDraft] = await Promise.all([
    listLanguages(),
    listWords(),
    getAdminDraft(user.id, AUTO_VERIFY_PROMPT_DRAFT_TYPE),
    getAdminDraft(user.id, buildAutoVerifySessionDraftType('words')),
  ]);
  const languages: Language[] = sbLanguages.map((language) => ({
    id: language.id,
    name_en: language.name_en ?? '',
    name_ko: language.name_ko,
    code: language.code,
  }));

  const languageMap = new Map(languages.map((l) => [l.code, l]));
  const words: Word[] = sbWords.map((word) => ({
    ...word,
    languages: languageMap.get(word.lang_code),
  }));
  const initialCustomPrompt =
    typeof promptDraft?.data?.prompt === 'string' && promptDraft.data.prompt.trim()
      ? promptDraft.data.prompt
      : null;

  const rawSessionData = sessionDraft?.data;
  const initialVerifySession: SavedAutoVerifySession | null =
    rawSessionData &&
    typeof rawSessionData === 'object' &&
    Array.isArray(rawSessionData.results) &&
    rawSessionData.results.length > 0
      ? {
          results: rawSessionData.results,
          decisionsByWordId:
            rawSessionData.decisionsByWordId &&
            typeof rawSessionData.decisionsByWordId === 'object' &&
            !Array.isArray(rawSessionData.decisionsByWordId)
              ? rawSessionData.decisionsByWordId
              : {},
          currentIndex:
            typeof rawSessionData.currentIndex === 'number' && Number.isFinite(rawSessionData.currentIndex)
              ? rawSessionData.currentIndex
              : 0,
          modelProvider:
            rawSessionData.modelProvider === 'deepseek' ||
            rawSessionData.modelProvider === 'gemini' ||
            rawSessionData.modelProvider === 'chatgpt'
              ? rawSessionData.modelProvider
              : 'chatgpt',
          updatedAt: sessionDraft?.updated_at ?? null,
        }
      : null;
  
  return (
    <>
      <AdminSidebar userEmail={user.email ?? ''} language={lang} />
      <WordsManager
        initialWords={words}
        languages={languages}
        initialCustomPrompt={initialCustomPrompt}
        initialVerifySession={initialVerifySession}
      />
    </>
  );
}

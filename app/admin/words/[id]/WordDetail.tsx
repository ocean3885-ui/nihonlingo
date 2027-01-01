'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, BookOpen, Info, Layers, Link2, MessageSquare, Pencil, Trash2, X, Save, Loader2, Zap, Volume2, RotateCw, Copy, Check, ChevronRight } from 'lucide-react';
import AudioButton from '@/components/AudioButton';
import { JapaneseText } from '@/components/japanese/JapaneseText';
import { extractJapaneseConjugationRows } from '@/lib/japanese/text';
import { getPublicUrl } from '@/lib/utils';

const POS_MAP: Record<string, string> = {
  'noun': '명사', 'verb': '동사', 'adjective': '형용사', 'adverb': '부사',
  'pronoun': '대명사', 'preposition': '전치사', 'conjunction': '접속사',
  'interjection': '감탄사', 'article': '관사', 'determiner': '한정사',
  'numeral': '수사', 'particle': '조사', 'auxiliary': '조동사',
  'adj': '형용사', 'adv': '부사', 'n': '명사', 'v': '동사',
  'prep': '전치사', 'pron': '대명사', 'conj': '접속사',
  'det': '한정사', 'adp': '전치사', 'aux': '조동사',
  'part': '조사', 'propn': '고유명사', 'num': '수사',
};

const POS_CANONICAL_MAP: Record<string, string> = {
  adjective: 'adj',
  adjetivo: 'adj',
  adverb: 'adv',
  adverbio: 'adv',
  article: 'det',
  conjunction: 'conj',
  determiner: 'det',
  interjection: 'interj',
  n: 'noun',
  nombre: 'noun',
  numeral: 'num',
  particle: 'part',
  preposition: 'prep',
  pronoun: 'pron',
  sustantivo: 'noun',
  v: 'verb',
  verbo: 'verb',
};

function formatPOS(pos: string): string {
  return POS_MAP[pos.toLowerCase()] || pos;
}

function formatGender(gender: string | null | undefined) {
  const normalized = String(gender || '').toLowerCase().trim();
  return GENDER_OPTIONS.find(option => option.value === normalized)?.label || gender || '';
}

function normalizePosKey(pos: string) {
  const key = String(pos || '').toLowerCase().trim();
  return POS_CANONICAL_MAP[key] || key || 'general';
}

const GRAMMAR_LABEL_MAP: Record<string, string> = {
  'cond': '조건부', 'futr': '미래', 'impf': '불완료 과거',
  'perf': '현재 완료', 'pres': '현재', 'pret': '단순 과거', 'subj': '접속법',
  's1': 'Yo', 's2': 'Tú', 's3': 'Él/Ella', 'p1': 'Nosotros', 'p2': 'Vosotros', 'p3': 'Ellos/Ellas',
  'ms': '남성 단수', 'mp': '남성 복수', 'fs': '여성 단수', 'fp': '여성 복수',
};

const TENSE_ORDER: Record<string, number> = {
  'pres': 1, 'present': 1, 'presente': 1,
  'pret': 2, 'preterite': 2, 'pretérito indefinido': 2,
  'futr': 3, 'future': 3, 'futuro': 3,
  'perf': 4, 'perfect': 4, 'present perfect': 4,
  'cond': 5, 'conditional': 5, 'condicional': 5,
  'impf': 6, 'imperfect': 6, 'pretérito imperfecto': 6,
};

const PERSON_ORDER: Record<string, number> = {
  's1': 1, 's2': 2, 's3': 3,
  'p1': 4, 'p2': 5, 'p3': 6,
  '1s': 1, '2s': 2, '3s': 3,
  '1p': 4, '2p': 5, '3p': 6,
};

const POS_OPTIONS = [
  { value: 'noun', label: '명사 (Noun)' },
  { value: 'verb', label: '동사 (Verb)' },
  { value: 'adjective', label: '형용사 (Adjective)' },
  { value: 'adverb', label: '부사 (Adverb)' },
  { value: 'particle', label: '조사 (Particle)' },
  { value: 'auxiliary', label: '조동사 (Auxiliary)' },
  { value: 'pronoun', label: '대명사 (Pronoun)' },
  { value: 'preposition', label: '전치사 (Preposition)' },
  { value: 'conjunction', label: '접속사 (Conjunction)' },
  { value: 'article', label: '관사 (Article)' },
  { value: 'numeral', label: '수사 (Numeral)' },
  { value: 'interjection', label: '감탄사 (Interjection)' },
];

const GENDER_OPTIONS = [
  { value: '', label: '없음 (None)' },
  { value: 'm', label: '남성 (m)' },
  { value: 'f', label: '여성 (f)' },
  { value: 'mf', label: '남/여 공통 (mf)' },
];

type MeaningEditRow = {
  pos: string;
  koText: string;
  enText: string;
};

type RegenerateModelProvider = 'chatgpt' | 'gemini' | 'deepseek';

const REGENERATE_MODEL_OPTIONS: {
  id: RegenerateModelProvider;
  name: string;
  description: string;
}[] = [
  { id: 'chatgpt', name: 'ChatGPT', description: 'OpenAI API 모델로 정밀 생성' },
  { id: 'gemini', name: 'Gemini', description: 'Google 모델로 빠른 생성' },
  { id: 'deepseek', name: 'DeepSeek', description: '기본 생성 모델로 생성' },
];

type KanjiEditRow = {
  kanji: string;
  meaning_ko: string;
  meaning_en: string;
  onyomi: string;
  kunyomi: string;
};

const KANJI_REGEX = /[\u4E00-\u9FFF\u3400-\u4DBF々]/;

const DIFFICULTY_LABELS: Record<number, string> = {
  1: '입문',
  2: 'N5',
  3: 'N4',
  4: 'N3',
  5: 'N2',
  6: 'N1',
};

function createKanjiEditRows(kanjiInfo: unknown): KanjiEditRow[] {
  if (!kanjiInfo || typeof kanjiInfo !== 'object' || Array.isArray(kanjiInfo)) {
    return [];
  }

  return Object.entries(kanjiInfo as Record<string, any>)
    .map(([kanji, entry]) => ({
      kanji: String(kanji || '').trim(),
      meaning_ko: typeof entry?.meaning_ko === 'string' ? entry.meaning_ko : '',
      meaning_en: typeof entry?.meaning_en === 'string' ? entry.meaning_en : '',
      onyomi: typeof entry?.onyomi === 'string' ? entry.onyomi : '',
      kunyomi: typeof entry?.kunyomi === 'string' ? entry.kunyomi : '',
    }))
    .filter((row) => row.kanji.length > 0);
}

function buildKanjiInfoObject(rows: KanjiEditRow[]): Record<string, { meaning_ko: string; meaning_en: string; onyomi: string; kunyomi: string }> {
  const result: Record<string, { meaning_ko: string; meaning_en: string; onyomi: string; kunyomi: string }> = {};
  for (const row of rows) {
    const kanji = row.kanji.trim();
    const meaning_ko = row.meaning_ko.trim();
    const meaning_en = row.meaning_en.trim();
    const onyomi = row.onyomi.trim();
    const kunyomi = row.kunyomi.trim();
    if (!kanji || (!meaning_ko && !meaning_en && !onyomi && !kunyomi)) continue;
    result[kanji] = { meaning_ko, meaning_en, onyomi, kunyomi };
  }
  return result;
}

function formatGrammarKey(key: string): string {
  const lowerKey = key.toLowerCase().trim();
  if (GRAMMAR_LABEL_MAP[lowerKey]) return GRAMMAR_LABEL_MAP[lowerKey];
  let formatted = lowerKey;
  const sortedKeys = Object.keys(GRAMMAR_LABEL_MAP).sort((a, b) => b.length - a.length);
  for (const k of sortedKeys) {
    if (formatted.includes(k)) {
      formatted = formatted.split(k).join(GRAMMAR_LABEL_MAP[k]);
    }
  }
  formatted = formatted.replace(/\s+/g, ' ').trim();
  if (formatted === lowerKey) return key.charAt(0).toUpperCase() + key.slice(1);
  return formatted;
}

function getMeaningDisplay(meaning: any): string {
  if (!meaning) return '-';
  if (typeof meaning === 'string') {
    try {
      const parsed = JSON.parse(meaning);
      return getMeaningDisplay(parsed);
    } catch (e) { return meaning; }
  }
  if (typeof meaning === 'object') {
    const val = meaning.ko || meaning.en || Object.values(meaning)[0];
    if (Array.isArray(val)) return val.join(', ');
    if (typeof val === 'string') return val;
  }
  return '-';
}

function highlightWord(sentence: string, wordToHighlight: string) {
  if (!wordToHighlight) return sentence;
  try {
    const parts = sentence.split(new RegExp(`(${wordToHighlight})`, 'gi'));
    return (
      <>
        {parts.map((part, i) => 
          part.toLowerCase() === wordToHighlight.toLowerCase() ? (
            <span key={i} className="font-bold text-editorial-primary underline decoration-2 underline-offset-4 dark:text-editorial-darkPrimary">{part}</span>
          ) : part
        )}
      </>
    );
  } catch (e) { return sentence; }
}

function getFullAudioUrl(path: string | null): string | null {
  return getPublicUrl(path);
}

function extractMeaningString(meaning: any): string {
  if (!meaning) return '';
  
  let data = meaning;
  if (typeof meaning === 'string') {
    try {
      data = JSON.parse(meaning);
    } catch (e) {
      return meaning;
    }
  }
  
  if (Array.isArray(data)) return data.join(', ');
  
  if (typeof data === 'object' && data !== null) {
    return Object.values(data)
      .map(val => Array.isArray(val) ? val.join(', ') : String(val))
      .filter(val => val && val !== 'null')
      .join('; ');
  }
  
  return typeof data === 'string' ? data : '';
}

function parseMeaningData(meaning: any): Record<string, string[]> {
  if (!meaning) return {};

  let data = meaning;
  if (typeof meaning === 'string') {
    try {
      data = JSON.parse(meaning);
    } catch {
      return meaning.trim() ? { general: [meaning.trim()] } : {};
    }
  }

  if (Array.isArray(data)) {
    const values = data.map(value => String(value).trim()).filter(Boolean);
    return values.length > 0 ? { general: values } : {};
  }

  if (typeof data !== 'object' || data === null) {
    const value = String(data).trim();
    return value ? { general: [value] } : {};
  }

  return Object.entries(data).reduce<Record<string, string[]>>((acc, [key, value]) => {
    const posKey = normalizePosKey(key);
    const values = Array.isArray(value)
      ? value.map(item => String(item).trim()).filter(Boolean)
      : typeof value === 'object' && value !== null
        ? Object.values(value).map(item => String(item).trim()).filter(Boolean)
        : [String(value || '').trim()].filter(Boolean);

    if (values.length > 0) {
      acc[posKey] = [...(acc[posKey] || []), ...values];
    }

    return acc;
  }, {});
}

function getMeaningRows(meaningKo: any, meaningEn: any, posList: string[] = []) {
  const koByPos = parseMeaningData(meaningKo);
  const enByPos = parseMeaningData(meaningEn);
  const orderedKeys = posList.map(normalizePosKey).filter(Boolean);
  const keySet = new Set([...orderedKeys, ...Object.keys(koByPos), ...Object.keys(enByPos)]);

  return Array.from(keySet)
    .sort((a, b) => {
      const aIndex = orderedKeys.indexOf(a);
      const bIndex = orderedKeys.indexOf(b);
      if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
      if (aIndex !== -1) return -1;
      if (bIndex !== -1) return 1;
      return a.localeCompare(b);
    })
    .map(key => ({
      pos: key,
      ko: koByPos[key] || [],
      en: enByPos[key] || [],
    }))
    .filter(row => row.ko.length > 0 || row.en.length > 0);
}

function createMeaningEditRows(word: any): MeaningEditRow[] {
  const rows = getMeaningRows(word.meaning_ko, word.meaning_en, word.pos || []);

  if (rows.length > 0) {
    return rows.map(row => ({
      pos: row.pos,
      koText: row.ko.join(', '),
      enText: row.en.join(', '),
    }));
  }

  const posList = Array.isArray(word.pos) && word.pos.length > 0 ? word.pos : ['noun'];
  return posList.map((pos: string) => ({
    pos: normalizePosKey(pos),
    koText: '',
    enText: '',
  }));
}

function splitMeaningText(value: string) {
  return value
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);
}

function buildMeaningObject(rows: MeaningEditRow[], field: 'koText' | 'enText') {
  return rows.reduce<Record<string, string[]>>((acc, row) => {
    const pos = normalizePosKey(row.pos);
    const values = splitMeaningText(row[field]);

    if (pos && values.length > 0) {
      acc[pos] = [...(acc[pos] || []), ...values];
    }

    return acc;
  }, {});
}

function hasDisplayableGrammarValue(value: any): boolean {
  if (value === null || value === undefined || value === '' || value === 'null') {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some(hasDisplayableGrammarValue);
  }

  if (typeof value === 'object') {
    return Object.values(value).some(hasDisplayableGrammarValue);
  }

  return true;
}

export default function WordDetail({
  word: initialWord,
  languages,
  nextUnverifiedWordId,
}: {
  word: any;
  languages: any[];
  nextUnverifiedWordId: number | null;
}) {
  const router = useRouter();
  const [word, setWord] = useState(initialWord);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [infoLoading, setInfoLoading] = useState(false);
  const [isRegenerateModalOpen, setIsRegenerateModalOpen] = useState(false);
  const [regenerateModelProvider, setRegenerateModelProvider] = useState<RegenerateModelProvider>('chatgpt');
  const [isDistractorModalOpen, setIsDistractorModalOpen] = useState(false);
  const [isSavingDistractors, setIsSavingDistractors] = useState(false);
  const [distractorJsonInput, setDistractorJsonInput] = useState('');
  const [distractorJsonError, setDistractorJsonError] = useState<string | null>(null);
  const [isDistractorPromptCopied, setIsDistractorPromptCopied] = useState(false);
  const [editingDistractorId, setEditingDistractorId] = useState<number | null>(null);
  const [distractorEditForm, setDistractorEditForm] = useState({
    distractor: '',
    meaning_ko: '',
    meaning_en: ''
  });
  
  const [formData, setFormData] = useState({
    word: initialWord.word,
    reading: initialWord.reading || '',
    romaji: initialWord.romaji || '',
    jlpt_level: initialWord.jlpt_level || '',
    lang_code: initialWord.lang_code,
    gender: String(initialWord.gender || '').toLowerCase(),
    meaningRows: createMeaningEditRows(initialWord),
    kanjiRows: createKanjiEditRows(initialWord.kanji_info),
    is_verified: initialWord.is_verified || false,
    difficulty: initialWord.difficulty || 1,
  });

  // Sync state when initialWord changes (e.g. navigation)
  useEffect(() => {
    setWord(initialWord);
    setFormData({
      word: initialWord.word,
      reading: initialWord.reading || '',
      romaji: initialWord.romaji || '',
      jlpt_level: initialWord.jlpt_level || '',
      lang_code: initialWord.lang_code,
      gender: String(initialWord.gender || '').toLowerCase(),
      meaningRows: createMeaningEditRows(initialWord),
      kanjiRows: createKanjiEditRows(initialWord.kanji_info),
      is_verified: initialWord.is_verified || false,
      difficulty: initialWord.difficulty || 1,
    });
  }, [initialWord]);

  // Handle toggle editing to reset form if needed
  useEffect(() => {
    if (isEditing) {
      setFormData({
        word: word.word,
        reading: word.reading || '',
        romaji: word.romaji || '',
        jlpt_level: word.jlpt_level || '',
        lang_code: word.lang_code,
        gender: String(word.gender || '').toLowerCase(),
        meaningRows: createMeaningEditRows(word),
        kanjiRows: createKanjiEditRows(word.kanji_info),
        is_verified: word.is_verified || false,
        difficulty: word.difficulty || 1,
      });
    }
  }, [isEditing, word]);

  const handleUpdate = async () => {
    if (!formData.word || !formData.lang_code) {
      alert('단어와 언어를 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      const normalizedRows = formData.meaningRows
        .map(row => ({
          ...row,
          pos: normalizePosKey(row.pos),
        }))
        .filter(row => row.pos && (row.koText.trim() || row.enText.trim()));

      if (normalizedRows.length === 0) {
        alert('최소 1개 품사의 뜻을 입력해주세요.');
        setLoading(false);
        return;
      }

      const posList = Array.from(new Set(normalizedRows.map(row => row.pos)));

      const res = await fetch('/api/admin/words', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: word.id,
          word: formData.word,
          reading: formData.reading.trim() || null,
          romaji: formData.romaji.trim() || null,
          jlpt_level: formData.jlpt_level || null,
          kanji_info: buildKanjiInfoObject(formData.kanjiRows),
          lang_code: formData.lang_code,
          meaning_ko: buildMeaningObject(normalizedRows, 'koText'),
          meaning_en: buildMeaningObject(normalizedRows, 'enText'),
          gender: formData.gender || null,
          pos: posList,
          audio_url: word.audio_url,
          is_verified: formData.is_verified,
          difficulty: formData.difficulty,
        }),
      });

      if (!res.ok) throw new Error('수정 실패');
      
      const updated = await res.json();
      setWord({ ...word, ...updated });
      setIsEditing(false);
      router.refresh();
    } catch (e) {
      alert('수정 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('정말 이 단어를 삭제하시겠습니까?')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/words?id=${word.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('삭제 실패');
      router.push('/admin/words');
      router.refresh();
    } catch (e) {
      alert('삭제 중 오류가 발생했습니다.');
      setLoading(false);
    }
  };

  const handleGenerateTTS = async () => {
    if (ttsLoading) return;
    setTtsLoading(true);
    try {
      const res = await fetch('/api/admin/words/generate-tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordId: word.id,
          text: word.word,
          langCode: word.lang_code
        })
      });

      if (!res.ok) throw new Error('TTS 생성 실패');
      
      const data = await res.json();
      setWord({ ...word, audio_url: data.audio_url });
      alert('오디오가 성공적으로 생성되었습니다.');
      router.refresh();
    } catch (e) {
      alert('오디오 생성 중 오류가 발생했습니다.');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleRegenerateInfo = async () => {
    if (infoLoading) return;

    setInfoLoading(true);
    try {
      const res = await fetch('/api/admin/words/regenerate-info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wordId: word.id, modelProvider: regenerateModelProvider })
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || '단어 정보 재생성 실패');
      }

      setWord({
        ...word,
        ...data,
        audio_url: word.audio_url,
        sentences: word.sentences,
        distractors: word.distractors,
        used_as_distractor_in: word.used_as_distractor_in,
      });
      setIsRegenerateModalOpen(false);
      alert('단어 정보가 재생성되었으며 검수 대기(미검수) 상태로 전환되었습니다.');
      router.refresh();
    } catch (e: any) {
      alert(e.message || '단어 정보 재생성 중 오류가 발생했습니다.');
    } finally {
      setInfoLoading(false);
    }
  };

  const handleMarkVerified = async () => {
    if (loading || word.is_verified) return;

    setLoading(true);
    try {
      const res = await fetch('/api/admin/words', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: word.id,
          is_verified: true,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || '검수 완료 처리 실패');
      }

      setWord({ ...word, ...data });
      setFormData((current) => ({ ...current, is_verified: true }));
      router.refresh();
    } catch (e: any) {
      alert(e.message || '검수 완료 처리 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleDeleteDistractor = async (distractorId: number) => {
    if (!confirm('정말 이 혼동 어휘를 삭제하시겠습니까?')) return;
    
    try {
      const res = await fetch(`/api/admin/words/distractors?id=${distractorId}`, {
        method: 'DELETE',
      });
      
      if (!res.ok) throw new Error('삭제 실패');
      
      // Update local state
      setWord({
        ...word,
        distractors: word.distractors.filter((d: any) => d.id !== distractorId)
      });
    } catch (e) {
      alert('삭제 중 오류가 발생했습니다.');
    }
  };

  const openDistractorModal = () => {
    setDistractorJsonInput('');
    setDistractorJsonError(null);
    setIsDistractorPromptCopied(false);
    setIsDistractorModalOpen(true);
  };

  const handleCopyDistractorPrompt = async () => {
    const languageName = word.lang_code === 'ja' ? 'Japanese' : `language code "${word.lang_code}"`;
    const prompt = `You are a Japanese language education expert designing vocabulary quiz distractors.
Create exactly 8 incorrect answer choices for a quiz asking for the specified English meaning of the source word below.

Source:
- word: ${JSON.stringify(word.word)}
- reading: ${JSON.stringify(word.reading || '')}
- language: ${languageName}
- part of speech: ${JSON.stringify(Array.isArray(word.pos) ? word.pos : [])}
- English meaning: ${JSON.stringify(getMeaningDisplay(word.meaning_en))}

Requirements:
1. Prefer words with the same part of speech as the source word.
2. Choose words that look similar, share kanji, or belong to a related topic, but have clearly different meanings.
3. Exclude synonyms or words that could also be accepted as the correct answer.
4. Exclude conjugated/inflected forms and simple spelling variants of the source word.
5. Use only real and natural ${languageName} words in standard dictionary form.
6. All 8 choices must be distinct.
7. Provide accurate Korean and English meanings for each distractor.
8. Do not include the source word itself.

Return only a JSON array in this exact format. Do not use markdown code fences or add explanations.
[
  {
    "word": "distractor word",
    "meaning_ko": "한국어 뜻",
    "meaning_en": "English meaning"
  }
]`;

    try {
      await navigator.clipboard.writeText(prompt);
      setIsDistractorPromptCopied(true);
      window.setTimeout(() => setIsDistractorPromptCopied(false), 1800);
    } catch {
      setDistractorJsonError('프롬프트를 클립보드에 복사하지 못했습니다.');
    }
  };

  const handleCreateDistractors = async () => {
    if (isSavingDistractors) return;

    let parsed: any;
    try {
      parsed = JSON.parse(distractorJsonInput);
    } catch {
      setDistractorJsonError('유효한 JSON 배열 형식이 아닙니다.');
      return;
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      setDistractorJsonError('최상위 값은 1개 이상의 항목을 가진 JSON 배열이어야 합니다.');
      return;
    }

    let items: { word: string; meaning_ko: string; meaning_en: string }[];
    try {
      items = parsed.map((item, index) => {
        if (
          typeof item.word !== 'string' ||
          typeof item.meaning_ko !== 'string' ||
          typeof item.meaning_en !== 'string' ||
          !item.word.trim() ||
          !item.meaning_ko.trim() ||
          !item.meaning_en.trim()
        ) {
          throw new Error(`${index + 1}번째 항목의 word, meaning_ko, meaning_en 값을 모두 입력해주세요.`);
        }

        return {
          word: item.word.trim(),
          meaning_ko: item.meaning_ko.trim(),
          meaning_en: item.meaning_en.trim(),
        };
      });
    } catch (e: any) {
      setDistractorJsonError(e.message || 'JSON 항목 형식이 올바르지 않습니다.');
      return;
    }

    setIsSavingDistractors(true);
    setDistractorJsonError(null);
    try {
      const res = await fetch('/api/admin/words/distractors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordId: word.id,
          items
        })
      });

      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        throw new Error(errorBody?.error || '등록 실패');
      }
      
      const newDistractors = await res.json();
      setWord({
        ...word,
        distractors: newDistractors
      });
      setIsDistractorModalOpen(false);
      setDistractorJsonInput('');
      alert(`${newDistractors.length}개의 혼동 어휘가 등록되었습니다.`);
    } catch (e: any) {
      setDistractorJsonError(e.message || '등록 중 오류가 발생했습니다.');
    } finally {
      setIsSavingDistractors(false);
    }
  };

  const startEditingDistractor = (d: any) => {
    setEditingDistractorId(d.id);
    setDistractorEditForm({
      distractor: d.distractor,
      meaning_ko: d.meaning_ko || '',
      meaning_en: d.meaning_en || ''
    });
  };

  const handleUpdateDistractor = async (id: number) => {
    try {
      const res = await fetch('/api/admin/words/distractors', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...distractorEditForm })
      });

      if (!res.ok) throw new Error('수정 실패');

      const payload = await res.json().catch(() => null);
      setWord({
        ...word,
        distractors: word.distractors.map((d: any) =>
          d.id === id
            ? (payload?.distractor ? { ...d, ...payload.distractor } : { ...d, ...distractorEditForm })
            : d
        )
      });
      setEditingDistractorId(null);
    } catch (e) {
      alert('수정 중 오류가 발생했습니다.');
    }
  };

  const validDeclensions = Object.entries(word.declensions || {}).filter(([_, val]) => hasDisplayableGrammarValue(val));
  const validConjugations = Object.entries(word.conjugations || {}).filter(([_, val]) => hasDisplayableGrammarValue(val));
  const meaningRows = getMeaningRows(word.meaning_ko, word.meaning_en, word.pos || []);
  const kanjiEntries = createKanjiEditRows(word.kanji_info);
  const wordHasKanji = KANJI_REGEX.test(String(word.word || ''));
  const usedAsDistractorIn = Array.isArray(word.used_as_distractor_in) ? word.used_as_distractor_in : [];
  const difficultyLabel = DIFFICULTY_LABELS[Number(word.difficulty)] || `Level ${word.difficulty ?? 1}`;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <Link
            href="/admin/words"
            className="inline-flex items-center font-sans text-sm font-medium text-editorial-inkMuted hover:text-editorial-primary dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkPrimary transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 mr-1 group-hover:-translate-x-1 transition-transform" />
            목록으로 돌아가기
          </Link>

          <div className="flex items-center gap-2">
            {!word.is_verified && (
              <button
                onClick={handleMarkVerified}
                disabled={loading}
                className="p-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-emerald-700 hover:bg-emerald-50 hover:border-emerald-200 dark:hover:text-emerald-300 dark:hover:bg-emerald-950/40 dark:hover:border-emerald-900/50 rounded-lg transition-colors disabled:opacity-50"
                title="검수 완료 처리"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
              </button>
            )}
            <button
              onClick={() => setIsRegenerateModalOpen(true)}
              disabled={loading || infoLoading}
              className="p-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-secondaryInk hover:bg-editorial-secondaryBg/60 hover:border-editorial-primary/40 dark:hover:text-editorial-darkSecondaryInk dark:hover:bg-editorial-darkSecondaryBg/40 dark:hover:border-editorial-darkPrimary/40 rounded-lg transition-colors disabled:opacity-50 group"
              title="단어 정보 재생성"
            >
              {infoLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <RotateCw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
              )}
            </button>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className={`p-2 rounded-lg border transition-colors ${isEditing ? 'bg-editorial-secondaryBg border-editorial-primary/40 text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:border-editorial-darkPrimary/40 dark:text-editorial-darkSecondaryInk' : 'bg-editorial-surface dark:bg-editorial-darkSurface border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary hover:border-editorial-primary/60 dark:hover:text-editorial-darkPrimary dark:hover:border-editorial-darkPrimary/60'}`}
              title={isEditing ? '취소' : '수정'}
            >
              {isEditing ? <X className="w-5 h-5" /> : <Pencil className="w-5 h-5" />}
            </button>
            <button
              onClick={handleDelete}
              disabled={loading}
              className="p-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-red-700 hover:bg-red-50 hover:border-red-200 dark:hover:text-red-300 dark:hover:bg-red-950/30 dark:hover:border-red-900/50 rounded-lg transition-colors disabled:opacity-50"
              title="삭제"
            >
              <Trash2 className="w-5 h-5" />
            </button>
            {nextUnverifiedWordId && (
              <Link
                href={`/admin/words/${nextUnverifiedWordId}`}
                className="p-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary hover:border-editorial-primary/60 dark:hover:text-editorial-darkPrimary dark:hover:border-editorial-darkPrimary/60 rounded-lg transition-colors"
                title="다음 검수 단어로 이동"
              >
                <ChevronRight className="w-5 h-5" />
              </Link>
            )}
          </div>
        </div>

        {isEditing ? (
          <div className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-6 space-y-4">
            <h2 className="font-editorial text-xl font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk flex items-center gap-2">
              <Pencil className="w-5 h-5 text-editorial-primary dark:text-editorial-darkPrimary" />
              단어 정보 수정
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">단어</label>
                <input
                  type="text"
                  value={formData.word}
                  onChange={(e) => setFormData({ ...formData, word: e.target.value })}
                  className="w-full px-4 py-2 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50 outline-none font-jp text-editorial-ink dark:text-editorial-darkInk"
                />
              </div>
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">언어</label>
                <div className="w-full px-4 py-2.5 bg-editorial-surfaceMid/70 dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-lg font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted text-sm">
                  {languages.find(l => l.code === formData.lang_code)?.name_ko || formData.lang_code}
                </div>
              </div>
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">읽기 (후리가나)</label>
                <input
                  type="text"
                  value={formData.reading}
                  onChange={(e) => setFormData({ ...formData, reading: e.target.value })}
                  placeholder="예: たべる"
                  className="w-full px-4 py-2 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50 outline-none text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60 font-jp"
                />
              </div>
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">로마자</label>
                <input
                  type="text"
                  value={formData.romaji}
                  onChange={(e) => setFormData({ ...formData, romaji: e.target.value })}
                  placeholder="예: taberu"
                  className="w-full px-4 py-2 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50 outline-none font-sans text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
                />
              </div>
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">JLPT 레벨</label>
                <select
                  value={formData.jlpt_level}
                  onChange={(e) => setFormData({ ...formData, jlpt_level: e.target.value })}
                  className="w-full px-4 py-2 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50 outline-none font-sans text-editorial-ink dark:text-editorial-darkInk"
                >
                  <option value="">미지정</option>
                  <option value="N5">N5</option>
                  <option value="N4">N4</option>
                  <option value="N3">N3</option>
                  <option value="N2">N2</option>
                  <option value="N1">N1</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">난이도</label>
                <select
                  value={formData.difficulty}
                  onChange={(e) => setFormData({ ...formData, difficulty: Number(e.target.value) })}
                  className="w-full px-4 py-2 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50 outline-none font-sans text-editorial-ink dark:text-editorial-darkInk"
                >
                  <option value="1">1단계 (입문/Beginner)</option>
                  <option value="2">2단계 (N5 초급)</option>
                  <option value="3">3단계 (N4 초중급)</option>
                  <option value="4">4단계 (N3 중급)</option>
                  <option value="5">5단계 (N2 중상급)</option>
                  <option value="6">6단계 (N1 고급)</option>
                </select>
              </div>
              <div className="space-y-1 flex items-center pt-5">
                <label className="flex items-center gap-2 cursor-pointer select-none font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                  <input
                    type="checkbox"
                    checked={formData.is_verified}
                    onChange={(e) => setFormData({ ...formData, is_verified: e.target.checked })}
                    className="w-5 h-5 accent-editorial-primary dark:accent-editorial-darkPrimary rounded"
                  />
                  검수 완료 표시
                </label>
              </div>
              <div className="md:col-span-2 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">품사별 의미</label>
                  <button
                    type="button"
                    onClick={() => setFormData({
                      ...formData,
                      meaningRows: [...formData.meaningRows, { pos: 'noun', koText: '', enText: '' }]
                    })}
                    className="font-sans text-xs font-semibold text-editorial-primary hover:text-editorial-primaryHover dark:text-editorial-darkPrimary dark:hover:opacity-80"
                  >
                    품사 추가
                  </button>
                </div>
                <div className="space-y-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow p-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
                  {formData.meaningRows.map((row, index) => (
                    <div key={index} className="grid grid-cols-1 gap-2 md:grid-cols-[160px_1fr_1fr_36px]">
                      <select
                        value={row.pos}
                        onChange={(e) => {
                          const nextRows = [...formData.meaningRows];
                          nextRows[index] = { ...row, pos: e.target.value };
                          setFormData({ ...formData, meaningRows: nextRows });
                        }}
                        className="w-full px-3 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary outline-none font-sans text-sm text-editorial-ink dark:text-editorial-darkInk"
                      >
                        {POS_OPTIONS.map(opt => (
                          <option key={opt.value} value={normalizePosKey(opt.value)}>{opt.label}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={row.koText}
                        onChange={(e) => {
                          const nextRows = [...formData.meaningRows];
                          nextRows[index] = { ...row, koText: e.target.value };
                          setFormData({ ...formData, meaningRows: nextRows });
                        }}
                        placeholder="한국어 뜻, 쉼표로 구분"
                        className="w-full px-3 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary outline-none font-sans text-sm text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
                      />
                      <input
                        type="text"
                        value={row.enText}
                        onChange={(e) => {
                          const nextRows = [...formData.meaningRows];
                          nextRows[index] = { ...row, enText: e.target.value };
                          setFormData({ ...formData, meaningRows: nextRows });
                        }}
                        placeholder="English meanings, comma-separated"
                        className="w-full px-3 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary outline-none font-sans text-sm text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (formData.meaningRows.length <= 1) return;
                          setFormData({
                            ...formData,
                            meaningRows: formData.meaningRows.filter((_, rowIndex) => rowIndex !== index)
                          });
                        }}
                        disabled={formData.meaningRows.length <= 1}
                        className="flex h-10 w-full items-center justify-center rounded-lg text-editorial-inkMuted transition-colors hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-editorial-darkInkMuted dark:hover:bg-red-950/30 dark:hover:text-red-300 md:w-9"
                        title="품사 행 삭제"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="md:col-span-2 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">한자 정보 (Kanji Info)</label>
                  <button
                    type="button"
                    onClick={() => setFormData({
                      ...formData,
                      kanjiRows: [...formData.kanjiRows, { kanji: '', meaning_ko: '', meaning_en: '', onyomi: '', kunyomi: '' }]
                    })}
                    className="font-sans text-xs font-semibold text-editorial-primary hover:text-editorial-primaryHover dark:text-editorial-darkPrimary dark:hover:opacity-80"
                  >
                    한자 추가
                  </button>
                </div>
                {formData.kanjiRows.length > 0 ? (
                  <div className="space-y-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow p-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
                    {formData.kanjiRows.map((row, index) => (
                      <div key={index} className="grid grid-cols-1 gap-2 md:grid-cols-[64px_1fr_1fr_1fr_1fr_36px]">
                        <input
                          type="text"
                          value={row.kanji}
                          onChange={(e) => {
                            const nextRows = [...formData.kanjiRows];
                            nextRows[index] = { ...row, kanji: e.target.value };
                            setFormData({ ...formData, kanjiRows: nextRows });
                          }}
                          placeholder="한자"
                          aria-label="한자"
                          className="w-full px-3 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary outline-none font-jp text-center text-sm font-bold text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
                        />
                        <input
                          type="text"
                          value={row.meaning_ko}
                          onChange={(e) => {
                            const nextRows = [...formData.kanjiRows];
                            nextRows[index] = { ...row, meaning_ko: e.target.value };
                            setFormData({ ...formData, kanjiRows: nextRows });
                          }}
                          placeholder="한국어 훈/뜻 (예: 먹을 식)"
                          aria-label="한자 한국어 뜻"
                          className="w-full px-3 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary outline-none font-sans text-sm text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
                        />
                        <input
                          type="text"
                          value={row.meaning_en}
                          onChange={(e) => {
                            const nextRows = [...formData.kanjiRows];
                            nextRows[index] = { ...row, meaning_en: e.target.value };
                            setFormData({ ...formData, kanjiRows: nextRows });
                          }}
                          placeholder="English meaning (e.g. eat, food)"
                          aria-label="한자 영어 뜻"
                          className="w-full px-3 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary outline-none font-sans text-sm text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
                        />
                        <input
                          type="text"
                          value={row.onyomi}
                          onChange={(e) => {
                            const nextRows = [...formData.kanjiRows];
                            nextRows[index] = { ...row, onyomi: e.target.value };
                            setFormData({ ...formData, kanjiRows: nextRows });
                          }}
                          placeholder="음독 (예: ショク)"
                          aria-label="음독"
                          className="w-full px-3 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary outline-none font-jp text-sm text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
                        />
                        <input
                          type="text"
                          value={row.kunyomi}
                          onChange={(e) => {
                            const nextRows = [...formData.kanjiRows];
                            nextRows[index] = { ...row, kunyomi: e.target.value };
                            setFormData({ ...formData, kanjiRows: nextRows });
                          }}
                          placeholder="훈독 (예: た.べる)"
                          aria-label="훈독"
                          className="w-full px-3 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:border-editorial-primary outline-none font-jp text-sm text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
                        />
                        <button
                          type="button"
                          onClick={() => setFormData({
                            ...formData,
                            kanjiRows: formData.kanjiRows.filter((_, rowIndex) => rowIndex !== index)
                          })}
                          className="flex h-10 w-full items-center justify-center rounded-lg text-editorial-inkMuted transition-colors hover:bg-red-50 hover:text-red-700 dark:text-editorial-darkInkMuted dark:hover:bg-red-950/30 dark:hover:text-red-300 md:w-9"
                          title="한자 행 삭제"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 px-4 py-3 font-sans text-xs text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted">
                    등록된 한자 정보가 없습니다. &ldquo;한자 추가&rdquo; 버튼을 눌러 추가하거나 단어 정보 재생성으로 자동 생성할 수 있습니다.
                  </div>
                )}
              </div>
              <div className="md:col-span-2 py-2">
                <div className="flex items-center justify-between p-4 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow rounded-lg border border-editorial-border/80 dark:border-editorial-darkBorder">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg border ${word.audio_url ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'}`}>
                      <Volume2 className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">오디오 데이터</p>
                      <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                        {word.audio_url ? '이미 등록된 오디오가 있습니다.' : '등록된 오디오가 없습니다. AI 음성을 생성해보세요.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {word.audio_url ? (
                      <>
                        <AudioButton fullSrc={getFullAudioUrl(word.audio_url)} />
                        <button
                          onClick={handleGenerateTTS}
                          disabled={ttsLoading}
                          className="p-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary hover:border-editorial-primary/60 dark:hover:text-editorial-darkPrimary dark:hover:border-editorial-darkPrimary/60 rounded-lg transition-colors disabled:opacity-50 group"
                          title="오디오 재생성"
                        >
                          {ttsLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RotateCw className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" />
                          )}
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={handleGenerateTTS}
                        disabled={ttsLoading}
                        className="px-4 py-2 rounded-full border border-editorial-primary/25 bg-editorial-secondaryBg/75 text-editorial-secondaryInk hover:bg-editorial-secondaryBg dark:border-editorial-darkPrimary/30 dark:bg-editorial-darkSecondaryBg/70 dark:text-editorial-darkSecondaryInk dark:hover:bg-editorial-darkSecondaryBg font-sans text-sm font-semibold transition-colors flex items-center gap-2 disabled:opacity-50"
                      >
                        {ttsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                        오디오 생성
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsEditing(false)}
                className="px-5 py-2 rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary font-sans text-sm font-semibold transition-colors"
              >
                취소
              </button>
              <button
                onClick={handleUpdate}
                disabled={loading}
                className="px-6 py-2 rounded-full bg-editorial-primary hover:bg-editorial-primaryHover text-white font-sans text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                저장하기
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-editorial-border dark:border-editorial-darkBorder pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-editorial-border/80 bg-editorial-surfaceLow text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted px-3 py-1 rounded-full font-mono text-xs font-semibold uppercase tracking-wider">
                  {word.lang_code}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {word.pos.map((p: string, idx: number) => (
                    <span key={idx} className="border border-editorial-border/80 bg-editorial-surfaceLow text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted px-2.5 py-1 rounded-full font-sans text-xs font-medium">
                      {formatPOS(p)}
                    </span>
                  ))}
                </div>
                {word.is_verified ? (
                  <span className="border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300 px-3 py-1 rounded-full font-sans text-xs font-semibold">
                    검수 완료
                  </span>
                ) : (
                  <span className="border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300 px-3 py-1 rounded-full font-sans text-xs font-semibold">
                    검수 대기
                  </span>
                )}
                {word.jlpt_level && (
                  <span className="bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk px-3 py-1 rounded-full font-mono text-xs font-semibold">
                    JLPT {word.jlpt_level}
                  </span>
                )}
                {word.difficulty && (
                  <span className="border border-editorial-border/80 bg-editorial-surfaceLow text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted px-3 py-1 rounded-full font-sans text-xs font-semibold">
                    난이도 <span className="font-mono tabular-nums">{word.difficulty}</span>단계 ({difficultyLabel})
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <span>ID: {word.id}</span>
                <span className="w-px h-3 bg-editorial-border dark:bg-editorial-darkBorder" />
                <span><span className="font-sans">등록일:</span> {new Date(word.created_at).toLocaleDateString('ko-KR')}</span>
                {word.updated_at && (
                  <>
                    <span className="w-px h-3 bg-editorial-border dark:bg-editorial-darkBorder" />
                    <span><span className="font-sans">수정일:</span> {new Date(word.updated_at).toLocaleDateString('ko-KR')}</span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-4">
                <h1 className="font-jp text-4xl font-bold text-editorial-ink dark:text-editorial-darkInk tracking-tight flex items-baseline gap-3 leading-tight break-words">
                  <JapaneseText text={word.word} reading={word.reading} romaji={word.romaji} showFuriganaOverride={true} showRomajiOverride={Boolean(word.romaji)} />
                </h1>
                {word.audio_url && (
                  <AudioButton fullSrc={getFullAudioUrl(word.audio_url)} />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow/80 px-4 py-2.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-sans font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">읽기</span>
                  <span className={`font-jp font-semibold ${word.reading ? 'text-editorial-ink dark:text-editorial-darkInk' : 'text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted/60'}`}>
                    {word.reading || '미등록'}
                  </span>
                </div>
                <span className="hidden h-3 w-px bg-editorial-border dark:bg-editorial-darkBorder sm:inline-block" />
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-sans font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">로마자</span>
                  <span className={`font-mono font-semibold ${word.romaji ? 'text-editorial-ink dark:text-editorial-darkInk' : 'text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted/60'}`}>
                    {word.romaji || '미등록'}
                  </span>
                </div>
                {!word.audio_url && (
                  <>
                    <span className="hidden h-3 w-px bg-editorial-border dark:bg-editorial-darkBorder sm:inline-block" />
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-sans font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
                        오디오 미등록
                      </span>
                      <button
                        type="button"
                        onClick={handleGenerateTTS}
                        disabled={ttsLoading}
                        className="inline-flex items-center gap-1 rounded-full border border-editorial-primary/25 bg-editorial-secondaryBg/75 px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-secondaryInk transition-colors hover:bg-editorial-secondaryBg disabled:opacity-50 dark:border-editorial-darkPrimary/30 dark:bg-editorial-darkSecondaryBg/70 dark:text-editorial-darkSecondaryInk"
                      >
                        {ttsLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
                        오디오 생성
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {!isEditing && (
        <div className="space-y-6">
          <section className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-editorial-primary dark:text-editorial-darkPrimary" />
                뜻과 의미
              </h2>
              <span className="rounded-full border border-editorial-border/80 bg-editorial-surfaceLow px-3 py-1 font-sans text-[11px] font-semibold text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                품사별 KO/EN 비교
              </span>
            </div>

            {meaningRows.length > 0 ? (
              <div className="divide-y divide-editorial-border/80 overflow-hidden rounded-lg border border-editorial-border dark:divide-editorial-darkBorder dark:border-editorial-darkBorder">
                {meaningRows.map((row) => (
                  <div key={row.pos} className="grid grid-cols-1 gap-2 bg-editorial-surface px-4 py-3 dark:bg-editorial-darkSurface md:grid-cols-[104px_1fr_1fr] md:items-start md:gap-4">
                    <div className="flex items-center gap-2 md:block">
                      <span className="inline-flex items-center rounded-full bg-editorial-secondaryBg px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                        {formatPOS(row.pos)}
                      </span>
                      <span className="font-mono text-[10px] font-semibold uppercase text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70 md:mt-1 md:block">
                        {row.pos}
                      </span>
                    </div>
                    <div className="flex min-w-0 gap-2">
                      <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold text-editorial-primary dark:text-editorial-darkPrimary">KO</span>
                      <p className="min-w-0 font-sans text-sm font-semibold leading-relaxed text-editorial-ink dark:text-editorial-darkInk">
                        {row.ko.length > 0 ? row.ko.join(', ') : <span className="text-editorial-inkMuted/50 dark:text-editorial-darkInkMuted/50">-</span>}
                      </p>
                    </div>
                    <div className="flex min-w-0 gap-2">
                      <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">EN</span>
                      <p className="min-w-0 font-sans text-sm font-medium leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                        {row.en.length > 0 ? row.en.join(', ') : <span className="text-editorial-inkMuted/50 dark:text-editorial-darkInkMuted/50">-</span>}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 p-6 text-center font-sans text-sm font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted">
                등록된 뜻 정보가 없습니다.
              </div>
            )}
          </section>

          {(kanjiEntries.length > 0 || wordHasKanji) && (
            <section className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk flex items-center gap-2">
                  <Layers className="w-4 h-4 text-editorial-primary dark:text-editorial-darkPrimary" />
                  한자 정보 (Kanji Info)
                </h2>
                {kanjiEntries.length > 0 && (
                  <span className="rounded-full border border-editorial-border/80 bg-editorial-surfaceLow px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                    {kanjiEntries.length}자
                  </span>
                )}
              </div>

              {kanjiEntries.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {kanjiEntries.map((entry) => (
                    <div
                      key={entry.kanji}
                      className="flex items-start gap-3.5 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow p-3.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-editorial-border bg-editorial-surface font-jp text-2xl font-bold text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk">
                        {entry.kanji}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1 text-xs">
                        <p className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                          {entry.meaning_ko || '-'}
                        </p>
                        {entry.meaning_en && (
                          <p className="font-sans text-xs italic text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                            {entry.meaning_en}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                          <span>
                            <span className="font-sans font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted mr-1">음독</span>
                            <span className="font-jp font-medium text-editorial-ink dark:text-editorial-darkInk">{entry.onyomi || '-'}</span>
                          </span>
                          <span>
                            <span className="font-sans font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted mr-1">훈독</span>
                            <span className="font-jp font-medium text-editorial-ink dark:text-editorial-darkInk">{entry.kunyomi || '-'}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 p-5 text-center font-sans text-sm text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted">
                  등록된 한자 정보가 없습니다. 수정하거나 단어 정보 재생성을 실행하세요.
                </div>
              )}
            </section>
          )}

          {(validDeclensions.length > 0 || validConjugations.length > 0) && (
            <div className="flex flex-col gap-4">
              {validDeclensions.length > 0 && (
                <section className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-6">
                  <h2 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk mb-4 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk" />
                    성·수 변화
                  </h2>
                  <div className="space-y-2">
                    {validDeclensions.map(([key, val]: [string, any]) => (
                      <div key={key} className="flex justify-between items-center py-1.5 border-b border-editorial-border/60 dark:border-editorial-darkBorder last:border-0">
                        <span className="font-sans text-sm font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">{formatGrammarKey(key)}</span>
                        <span className="font-jp text-sm font-bold text-editorial-ink dark:text-editorial-darkInk">{String(val)}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {validConjugations.length > 0 && (
                <section className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-6">
                  <h2 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk mb-4 flex items-center gap-2">
                    <Info className="w-4 h-4 text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk" />
                    활용형
                  </h2>
                  {(() => {
                    const jpConjugations = extractJapaneseConjugationRows(word.conjugations, 'ko');
                    if (jpConjugations.rows.length > 0) {
                      return (
                        <div className="space-y-3">
                          {jpConjugations.groupLabel && (
                            <span className="inline-flex rounded-full bg-editorial-secondaryBg px-3 py-1 font-sans text-xs font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                              {jpConjugations.groupLabel}
                            </span>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {jpConjugations.rows.map((row) => (
                              <div key={row.key} className="p-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow rounded-lg border border-editorial-border/80 dark:border-editorial-darkBorder">
                                <div className="font-sans text-xs font-semibold text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk mb-1">{row.label}</div>
                                <div className="text-base font-bold text-editorial-ink dark:text-editorial-darkInk font-jp">{row.value}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {validConjugations
                          .sort(([a], [b]) => {
                            const orderA = TENSE_ORDER[a.toLowerCase()] || 99;
                            const orderB = TENSE_ORDER[b.toLowerCase()] || 99;
                            return orderA - orderB;
                          })
                          .map(([key, val]: [string, any]) => (
                            <div key={key} className="p-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow rounded-lg border border-editorial-border/80 dark:border-editorial-darkBorder">
                              <h3 className="font-sans text-xs font-semibold text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk uppercase mb-2 pb-1 border-b border-editorial-border/70 dark:border-editorial-darkBorder flex justify-between items-baseline">
                                {formatGrammarKey(key)}
                                <span className="font-mono text-[9px] text-editorial-inkMuted dark:text-editorial-darkInkMuted font-normal uppercase">{key}</span>
                              </h3>
                              {typeof val === 'object' && val !== null ? (
                                <div className="space-y-1">
                                  {Object.entries(val)
                                    .sort(([a], [b]) => {
                                      const orderA = PERSON_ORDER[a.toLowerCase()] || 99;
                                      const orderB = PERSON_ORDER[b.toLowerCase()] || 99;
                                      return orderA - orderB;
                                    })
                                    .map(([subKey, subVal]: [string, any]) => (
                                      <div key={subKey} className="flex justify-between items-center py-0.5">
                                        <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">{formatGrammarKey(subKey)}</span>
                                        <span className="font-jp text-base font-medium text-editorial-ink dark:text-editorial-darkInk">{String(subVal)}</span>
                                      </div>
                                    ))}
                                </div>
                              ) : (
                                <div className="font-jp text-base font-bold text-editorial-ink dark:text-editorial-darkInk">{String(val)}</div>
                              )}
                            </div>
                          ))}
                      </div>
                    );
                  })()}
                </section>
              )}
            </div>
          )}

          <section className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk flex items-center gap-2">
                  <Zap className="w-4 h-4 text-editorial-primary dark:text-editorial-darkPrimary" />
                  혼동 어휘 (Distractors)
                </h2>
                {word.distractors && word.distractors.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-editorial-tertiaryBg px-2.5 py-0.5 font-sans text-[11px] font-semibold text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk">
                    <Link2 className="h-3 w-3" />
                    단어 연결{' '}
                    <span className="font-mono tabular-nums">
                      {word.distractors.filter((d: any) => Boolean(d.distractor_word_id)).length} / {word.distractors.length}
                    </span>
                  </span>
                )}
              </div>
              <button
                onClick={openDistractorModal}
                className="px-3.5 py-1.5 rounded-full border border-editorial-primary/25 bg-editorial-secondaryBg/75 text-editorial-secondaryInk hover:bg-editorial-secondaryBg dark:border-editorial-darkPrimary/30 dark:bg-editorial-darkSecondaryBg/70 dark:text-editorial-darkSecondaryInk dark:hover:bg-editorial-darkSecondaryBg font-sans text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <RotateCw className="w-3.5 h-3.5" />
                혼동 어휘 생성
              </button>
            </div>
            {word.distractors && word.distractors.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {word.distractors.map((d: any, idx: number) => (
                  <div key={idx} className="p-4 rounded-lg bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border border-editorial-border/80 dark:border-editorial-darkBorder hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50 transition-colors group relative">
                    {editingDistractorId === d.id ? (
                      <div className="space-y-3">
                        <input
                          type="text"
                          value={distractorEditForm.distractor}
                          onChange={(e) => setDistractorEditForm({ ...distractorEditForm, distractor: e.target.value })}
                          className="w-full px-3 py-2 font-jp text-sm font-bold border border-editorial-border dark:border-editorial-darkBorder rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface text-editorial-ink dark:text-editorial-darkInk focus:border-editorial-primary outline-none"
                          placeholder="단어"
                        />
                        <input
                          type="text"
                          value={distractorEditForm.meaning_ko}
                          onChange={(e) => setDistractorEditForm({ ...distractorEditForm, meaning_ko: e.target.value })}
                          className="w-full px-3 py-2 font-sans text-xs border border-editorial-border dark:border-editorial-darkBorder rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface text-editorial-ink dark:text-editorial-darkInk focus:border-editorial-primary outline-none"
                          placeholder="한국어 뜻"
                        />
                        <input
                          type="text"
                          value={distractorEditForm.meaning_en}
                          onChange={(e) => setDistractorEditForm({ ...distractorEditForm, meaning_en: e.target.value })}
                          className="w-full px-3 py-2 font-sans text-xs border border-editorial-border dark:border-editorial-darkBorder rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface text-editorial-ink dark:text-editorial-darkInk focus:border-editorial-primary outline-none"
                          placeholder="영어 뜻"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditingDistractorId(null)}
                            className="px-3 py-1 rounded-full border border-editorial-border bg-editorial-surface font-sans text-xs font-semibold text-editorial-inkMuted hover:text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted"
                          >
                            취소
                          </button>
                          <button
                            onClick={() => handleUpdateDistractor(d.id)}
                            className="px-3.5 py-1 rounded-full font-sans text-xs font-semibold bg-editorial-primary hover:bg-editorial-primaryHover text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
                          >
                            저장
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-jp text-lg font-bold text-editorial-ink dark:text-editorial-darkInk group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors">
                              {d.distractor}
                            </p>
                            {d.distractor_word_id ? (
                              <Link
                                href={`/admin/words/${d.distractor_word_id}`}
                                className="inline-flex items-center gap-1 rounded-full bg-editorial-tertiaryBg px-2.5 py-0.5 font-sans text-[11px] font-semibold text-editorial-tertiaryInk transition-opacity hover:opacity-85 dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk"
                              >
                                <Link2 className="h-3 w-3" />
                                <span>단어 연결</span>
                                <span className="font-mono tabular-nums">#{d.distractor_word_id}</span>
                                {d.linked_word?.reading && d.linked_word.reading !== d.distractor && (
                                  <span className="font-jp font-normal opacity-85">({d.linked_word.reading})</span>
                                )}
                              </Link>
                            ) : (
                              <span className="rounded-full border border-editorial-border/80 bg-editorial-surface px-2 py-0.5 font-sans text-[11px] font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted">
                                미연결
                              </span>
                            )}
                          </div>
                          {d.meaning_ko && (
                            <p className="font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted mt-1">{d.meaning_ko}</p>
                          )}
                          {d.meaning_en && (
                            <p className="font-sans text-xs text-editorial-inkMuted/80 dark:text-editorial-darkInkMuted/80 italic mt-0.5">{d.meaning_en}</p>
                          )}
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => startEditingDistractor(d)}
                            className="p-1.5 text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary dark:hover:text-editorial-darkPrimary hover:bg-editorial-secondaryBg/60 dark:hover:bg-editorial-darkSecondaryBg/40 rounded-lg transition-colors"
                            title="수정"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteDistractor(d.id)}
                            className="p-1.5 text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
                            title="삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-editorial-surfaceLow/60 dark:bg-editorial-darkSurfaceLow rounded-lg border border-dashed border-editorial-border dark:border-editorial-darkBorder">
                <p className="font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">등록된 혼동 어휘가 없습니다.</p>
              </div>
            )}
          </section>

          {usedAsDistractorIn.length > 0 && (
            <section className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk" />
                  오답으로 연결된 단어 (<span className="font-mono tabular-nums">{usedAsDistractorIn.length}</span>)
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {usedAsDistractorIn.map((item: { distractor_id: number; word_id: number; word: string; reading: string | null; jlpt_level: string | null }) => (
                  <Link
                    key={item.word_id}
                    href={`/admin/words/${item.word_id}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border/80 bg-editorial-tertiaryBg/45 px-3 py-1.5 font-sans text-xs font-semibold text-editorial-tertiaryInk transition-colors hover:border-editorial-primary/60 hover:bg-editorial-tertiaryBg/80 dark:border-editorial-darkBorder dark:bg-editorial-darkTertiaryBg/40 dark:text-editorial-darkTertiaryInk dark:hover:border-editorial-darkPrimary/60"
                  >
                    <span className="font-jp text-sm font-bold text-editorial-ink dark:text-editorial-darkInk">{item.word}</span>
                    {item.reading && item.reading !== item.word && (
                      <span className="font-jp font-normal text-editorial-inkMuted dark:text-editorial-darkInkMuted">({item.reading})</span>
                    )}
                    {item.jlpt_level && (
                      <span className="font-mono text-[10px] font-semibold text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk">{item.jlpt_level}</span>
                    )}
                    <span className="font-mono text-[10px] tabular-nums opacity-75">#{item.word_id}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-6">
            <h2 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk" />
              관련 문장 (<span className="font-mono tabular-nums">{word.sentences?.length || 0}</span>)
            </h2>
            {word.sentences && word.sentences.length > 0 ? (
              <div className="space-y-3">
                {word.sentences.map((s: any, idx: number) => (
                  <div key={idx} className="p-4 rounded-lg bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border border-editorial-border/80 dark:border-editorial-darkBorder hover:border-editorial-primary/60 dark:hover:border-editorial-darkPrimary/60 transition-colors group relative">
                    <div className="flex justify-between items-start">
                      <Link href={`/admin/sentences/${s.id}`} className="flex-1 min-w-0">
                        <p className="font-jp text-lg font-bold text-editorial-ink dark:text-editorial-darkInk group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors mb-1 break-words">
                          {highlightWord(s.sentence, s.used_as || word.word)}
                        </p>
                        <p className="font-sans text-base text-editorial-inkMuted dark:text-editorial-darkInkMuted break-words">{s.translation}</p>
                      </Link>
                      {s.audio_url && (
                        <div className="ml-3 flex-shrink-0 relative z-10">
                          <AudioButton fullSrc={getFullAudioUrl(s.audio_url)} />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-editorial-surfaceLow/60 dark:bg-editorial-darkSurfaceLow rounded-lg border border-dashed border-editorial-border dark:border-editorial-darkBorder">
                <p className="font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">연결된 문장이 아직 없습니다.</p>
              </div>
            )}
          </section>
        </div>
      )}

      {isRegenerateModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-editorial-ink/60 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-lg border border-editorial-border bg-editorial-surface p-5 shadow-xl dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
            <div className="mb-4">
              <h3 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk">단어 정보 재생성</h3>
              <p className="mt-1 font-sans text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                읽기, 로마자, JLPT 레벨, 한자 정보, 품사, 뜻, 난이도, 활용형을 선택한 AI 모델로 다시 생성해 덮어씁니다.
              </p>
              <p className="mt-1.5 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                기존 표제어·오디오·혼동 어휘는 유지되며, 검수 상태는{' '}
                <span className="font-semibold text-amber-800 dark:text-amber-300">검수 대기(미검수)</span>로 전환됩니다.
              </p>
            </div>

            <div className="space-y-2">
              {REGENERATE_MODEL_OPTIONS.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                    regenerateModelProvider === option.id
                      ? 'border-editorial-primary bg-editorial-secondaryBg/40 dark:border-editorial-darkPrimary dark:bg-editorial-darkSecondaryBg/35'
                      : 'border-editorial-border bg-editorial-surfaceLow/50 hover:bg-editorial-surfaceLow dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:hover:bg-editorial-darkSurfaceHigh'
                  }`}
                >
                  <input
                    type="radio"
                    name="regenerate-model-provider"
                    value={option.id}
                    checked={regenerateModelProvider === option.id}
                    onChange={() => setRegenerateModelProvider(option.id)}
                    className="mt-1 h-4 w-4 accent-editorial-primary dark:accent-editorial-darkPrimary"
                  />
                  <span>
                    <span className="block font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">{option.name}</span>
                    <span className="block font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">{option.description}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsRegenerateModalOpen(false)}
                disabled={infoLoading}
                className="rounded-full border border-editorial-border bg-editorial-surface px-4 py-2 font-sans text-sm font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => void handleRegenerateInfo()}
                disabled={infoLoading}
                className="inline-flex items-center gap-2 rounded-full bg-editorial-primary px-5 py-2 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
              >
                {infoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
                재생성 실행
              </button>
            </div>
          </div>
        </div>
      )}

      {isDistractorModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-editorial-ink/60 backdrop-blur-sm"
            onClick={() => !isSavingDistractors && setIsDistractorModalOpen(false)}
          />
          <div className="relative w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder shadow-2xl">
            <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-editorial-border dark:border-editorial-darkBorder bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow">
              <div>
                <h3 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk">혼동 어휘 JSON 등록</h3>
                <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted mt-1">
                  <span className="font-jp font-semibold text-editorial-ink dark:text-editorial-darkInk">{word.word}</span>에 연결할 혼동 어휘 배열을 입력하세요.
                </p>
              </div>
              <button
                onClick={() => setIsDistractorModalOpen(false)}
                disabled={isSavingDistractors}
                className="p-2 text-editorial-inkMuted hover:text-editorial-ink dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk hover:bg-editorial-surfaceMid dark:hover:bg-editorial-darkSurfaceHigh rounded-lg transition-colors disabled:opacity-50"
                title="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto max-h-[calc(90vh-150px)]">
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-editorial-border bg-editorial-tertiaryBg/45 p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkTertiaryBg/35 sm:flex-row sm:items-center">
                <div>
                  <p className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">ChatGPT로 JSON 생성</p>
                  <p className="mt-1 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    단어·품사·영어 뜻을 포함한 생성 프롬프트를 복사합니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyDistractorPrompt()}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-editorial-primary px-4 py-2 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
                >
                  {isDistractorPromptCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {isDistractorPromptCopied ? '프롬프트 복사됨' : '프롬프트 생성'}
                </button>
              </div>

              <textarea
                value={distractorJsonInput}
                onChange={(e) => {
                  setDistractorJsonInput(e.target.value);
                  setDistractorJsonError(null);
                }}
                className="w-full h-[420px] p-4 font-mono text-xs sm:text-sm bg-editorial-darkSurfaceLowest text-editorial-darkInk rounded-lg border border-editorial-border dark:border-editorial-darkBorder outline-none resize-none focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50"
                spellCheck={false}
                placeholder={`[
  {
    "word": "혼동어휘",
    "meaning_ko": "한국어 뜻",
    "meaning_en": "English meaning"
  }
]`}
              />

              {distractorJsonError && (
                <div className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-900/50 font-sans text-sm font-medium text-red-700 dark:text-red-300">
                  {distractorJsonError}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-editorial-border dark:border-editorial-darkBorder bg-editorial-surface dark:bg-editorial-darkSurface">
              <button
                onClick={() => setIsDistractorModalOpen(false)}
                disabled={isSavingDistractors}
                className="px-5 py-2 rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted font-sans text-sm font-semibold hover:border-editorial-primary hover:text-editorial-primary transition-colors disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                취소
              </button>
              <button
                onClick={handleCreateDistractors}
                disabled={isSavingDistractors || !distractorJsonInput.trim()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-editorial-primary hover:bg-editorial-primaryHover text-white font-sans text-sm font-semibold transition-colors disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
              >
                {isSavingDistractors ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                등록하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

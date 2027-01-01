import { hasJapaneseCharacters, segmentJapaneseScrambleChunks, stripEdgePunctuation } from '@/lib/japanese/text';

/** Deterministic question layout; shuffling and session state belong to the client. */
export interface AdaptiveScrambleToken {
  id: number;
  text: string;
}

export function normalizeScrambleWords(sentence: string, scrambleChunks?: string[] | null) {
  if (Array.isArray(scrambleChunks)) {
    const cleaned = scrambleChunks
      .map((chunk) => (typeof chunk === 'string' ? stripEdgePunctuation(chunk) : ''))
      .filter(Boolean);
    if (cleaned.length >= 2) {
      return cleaned;
    }
  }

  const trimmed = sentence.trim();
  if (hasJapaneseCharacters(trimmed) && trimmed.split(/\s+/).length < 2) {
    return segmentJapaneseScrambleChunks(trimmed);
  }

  return sentence.split(/\s+/)
    .map(word => stripEdgePunctuation(word).toLowerCase())
    .filter(Boolean);
}

export function isScrambleEligibleSentence(sentence: string, scrambleChunks?: string[] | null) {
  return normalizeScrambleWords(sentence, scrambleChunks).length >= 2;
}

export function buildScrambleQuestion(
  sentence: string,
  proficiencyLevel = 0,
  scrambleChunks?: string[] | null,
) {
  const words = normalizeScrambleWords(sentence, scrambleChunks);
  const joiner = hasJapaneseCharacters(sentence) ? '' : ' ';
  const beginner = !Number.isFinite(proficiencyLevel) || proficiencyLevel < 2;
  const maxPieces = beginner ? 6 : 8;
  // Keep short sentences (<= 4 words) as individual words and at least 4 pieces when grouping longer sentences.
  const desiredPieces = beginner ? Math.max(4, Math.ceil(words.length / 2)) : words.length;
  const pieceCount = Math.min(words.length, maxPieces, Math.max(2, desiredPieces));
  const tokens: AdaptiveScrambleToken[] = [];
  for (let index = 0; index < pieceCount; index++) {
    const from = Math.floor(index * words.length / pieceCount);
    const to = Math.floor((index + 1) * words.length / pieceCount);
    tokens.push({ id: index, text: words.slice(from, to).join(joiner) });
  }
  // Only reveal the first piece when enough selectable pieces remain (at least 3 selectable pieces).
  const fixedTokens = beginner && tokens.length >= 4 ? tokens.slice(0, 1) : [];
  return {
    tokens,
    fixedTokens,
    selectableTokens: tokens.slice(fixedTokens.length),
    grouped: tokens.length < words.length,
  };
}

export function isScrambleAnswerCorrect(
  question: ReturnType<typeof buildScrambleQuestion>,
  selected: AdaptiveScrambleToken[],
) {
  if (!question.tokens.length || selected.length !== question.selectableTokens.length) return false;
  const ids = new Set(selected.map(token => token.id));
  if (ids.size !== selected.length || selected.some(token => !question.selectableTokens.some(candidate => candidate.id === token.id && candidate.text === token.text))) return false;
  return [...question.fixedTokens, ...selected].map(token => token.text).join(' ') === question.tokens.map(token => token.text).join(' ');
}

export function getScrambleInstruction(grouped: boolean, language: 'ko' | 'en') {
  return language === 'ko'
    ? grouped ? '단어 묶음을 순서대로 놓아보세요.' : '단어를 순서대로 놓아보세요.'
    : grouped ? 'Put the word groups in order.' : 'Put the words in order.';
}

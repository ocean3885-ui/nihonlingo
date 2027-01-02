import { GoogleGenerativeAI } from '@google/generative-ai';
import { PROMPT_POS_LIST, normalizePosList } from '@/lib/words/pos';

const OPENAI_RESPONSES_API_URL = 'https://api.openai.com/v1/responses';
const OPENAI_MODEL = process.env.CHATGPT_MODEL || 'gpt-5.4-mini';
const DEEPSEEK_CHAT_API_URL = 'https://api.deepseek.com/chat/completions';
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-v4-flash';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-pro';

export type WordGenerationProvider = 'deepseek' | 'chatgpt' | 'gemini';

export function normalizeWordGenerationProvider(value: unknown): WordGenerationProvider {
  return value === 'chatgpt' || value === 'gemini' ? value : 'deepseek';
}

export function getDefaultWordGenerationProvider(): WordGenerationProvider {
  if (process.env.OPENAI_API_KEY) return 'chatgpt';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  return 'deepseek';
}

/**
 * 단어 정보 생성을 위한 인터페이스 정의
 */
export interface WordInfo {
  word: string;
  reading?: string | null;
  romaji?: string | null;
  jlpt_level?: 'N5' | 'N4' | 'N3' | 'N2' | 'N1' | null;
  kanji_info?: Record<string, unknown>;
  pos: string[];
  meaning_ko: Record<string, string[] | string>;
  meaning_en: Record<string, string[] | string>;
  gender: 'm' | 'f' | 'mf' | null;
  difficulty?: number;
  conjugations?: Record<string, unknown>;
  declensions?: {
    ms?: string;
    mp?: string;
    fs?: string;
    fp?: string;
  };
  error?: string;
}

export interface SentenceWordCandidate {
  surface: string;
  lemma: string;
  pos?: string[];
}

export interface SentenceWordExtractionResult {
  index: number;
  words: SentenceWordCandidate[];
  excludedWords: string[];
}

export interface WordInfoGenerationContext {
  surface?: string;
  expectedPos?: string[];
  sentence?: string;
  sentences?: string[];
}

export interface WordInfoGenerationRequest {
  lemma: string;
  context?: WordInfoGenerationContext;
}

function inferExpectedPosFromSurface(_lemma: string, _surface?: string): string[] {
  return [];
}

function stripJsonCodeFence(text: string) {
  const trimmed = text.trim();

  if (trimmed.startsWith('```json')) {
    return trimmed.slice(7, trimmed.endsWith('```') ? -3 : undefined).trim();
  }

  if (trimmed.startsWith('```')) {
    return trimmed.slice(3, trimmed.endsWith('```') ? -3 : undefined).trim();
  }

  return trimmed;
}

function extractOpenAIResponseText(responseJson: any) {
  if (typeof responseJson.output_text === 'string') {
    return responseJson.output_text;
  }

  for (const item of responseJson.output || []) {
    for (const content of item.content || []) {
      if (typeof content.text === 'string') {
        return content.text;
      }
    }
  }

  throw new Error('OpenAI API 응답에서 텍스트 출력을 찾을 수 없습니다.');
}

function parseJsonText(text: string, providerName: string) {
  const trimmed = stripJsonCodeFence(text);

  try {
    return JSON.parse(trimmed);
  } catch {
    const objectStart = trimmed.indexOf('{');
    const objectEnd = trimmed.lastIndexOf('}');
    if (objectStart !== -1 && objectEnd > objectStart) {
      try {
        return JSON.parse(trimmed.slice(objectStart, objectEnd + 1));
      } catch {
        // Fall through to the clearer error below.
      }
    }

    const snippet = trimmed.slice(0, 120);
    throw new Error(`${providerName} API가 JSON이 아닌 응답을 반환했습니다: ${snippet}`);
  }
}

function isRetryableOpenAIError(message: string) {
  const lower = message.toLowerCase();
  return (
    lower.includes('upstream') ||
    lower.includes('temporarily unavailable') ||
    lower.includes('timeout') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504')
  );
}

async function generateChatGptJson(prompt: string, systemInstruction: string) {
  const apiKey = process.env.CHATGPT_API_KEY;

  if (!apiKey) {
    throw new Error('CHATGPT_API_KEY is not set in environment variables.');
  }

  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
    const response = await fetch(OPENAI_RESPONSES_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        instructions: systemInstruction,
        input: prompt,
        text: {
          format: { type: 'json_object' },
        },
      }),
    });

    const responseJson = await response.json();

    if (!response.ok) {
      const message = responseJson?.error?.message || response.statusText;
      throw new Error(`OpenAI API error: ${response.status} ${message}`);
    }

      return parseJsonText(extractOpenAIResponseText(responseJson), 'ChatGPT');
    } catch (error: any) {
      lastError = error;
      const message = String(error?.message || error);

      if (attempt === 0 && isRetryableOpenAIError(message)) {
        continue;
      }

      break;
    }
  }

  try {
    throw lastError;
  } catch (error: any) {
    const message = String(error?.message || error);

    if (message.includes('401')) {
      throw new Error('OpenAI API 인증에 실패했습니다. CHATGPT_API_KEY 값을 확인해주세요.');
    }

    if (message.includes('429')) {
      throw new Error('OpenAI API 요청 한도 또는 결제 한도에 도달했습니다. 사용량/결제 상태를 확인하거나 잠시 후 다시 시도해주세요.');
    }

    if (isRetryableOpenAIError(message)) {
      throw new Error('OpenAI API가 일시적으로 불안정한 응답을 반환했습니다. 잠시 후 다시 시도해주세요.');
    }

    throw error;
  }
}

function extractChatCompletionText(responseJson: any, providerName: string) {
  const text = responseJson?.choices?.[0]?.message?.content;
  if (typeof text === 'string') {
    return text;
  }

  throw new Error(`${providerName} API 응답에서 텍스트 출력을 찾을 수 없습니다.`);
}

async function generateDeepseekJson(prompt: string, systemInstruction: string) {
  const apiKey = process.env.DEEPSEEK_API_KEY;

  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY is not set in environment variables.');
  }

  const response = await fetch(DEEPSEEK_CHAT_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      stream: false,
    }),
  });

  const responseJson = await response.json();

  if (!response.ok) {
    const message = responseJson?.error?.message || response.statusText;
    throw new Error(`DeepSeek API error: ${response.status} ${message}`);
  }

  return parseJsonText(extractChatCompletionText(responseJson, 'DeepSeek'), 'DeepSeek');
}

async function generateDeepseekText(prompt: string, systemInstruction: string) {
  const apiKey = process.env.DEEPSEEK_API_KEY;

  if (!apiKey) {
    throw new Error('DEEPSEEK_API_KEY is not set in environment variables.');
  }

  const response = await fetch(DEEPSEEK_CHAT_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: prompt },
      ],
      stream: false,
    }),
  });

  const responseJson = await response.json();

  if (!response.ok) {
    const message = responseJson?.error?.message || response.statusText;
    throw new Error(`DeepSeek API error: ${response.status} ${message}`);
  }

  return extractChatCompletionText(responseJson, 'DeepSeek').trim();
}

async function generateGeminiJson(prompt: string, systemInstruction: string) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment variables.');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: GEMINI_MODEL,
    systemInstruction,
  });
  const result = await model.generateContent(prompt);
  const text = result.response.text();

  return parseJsonText(text, 'Gemini');
}

async function generateGeminiText(prompt: string, systemInstruction: string) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set in environment variables.');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: GEMINI_MODEL,
    systemInstruction,
  });
  const result = await model.generateContent(prompt);

  return result.response.text().trim();
}

async function generateChatGptText(prompt: string, systemInstruction: string) {
  const apiKey = process.env.CHATGPT_API_KEY;

  if (!apiKey) {
    throw new Error('CHATGPT_API_KEY is not set in environment variables.');
  }

  const response = await fetch(OPENAI_RESPONSES_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      instructions: systemInstruction,
      input: prompt,
    }),
  });

  const responseJson = await response.json();

  if (!response.ok) {
    const message = responseJson?.error?.message || response.statusText;
    throw new Error(`OpenAI API error: ${response.status} ${message}`);
  }

  return extractOpenAIResponseText(responseJson).trim();
}

export async function generateProviderJson(
  providerValue: WordGenerationProvider,
  prompt: string,
  systemInstruction: string
) {
  const provider = normalizeWordGenerationProvider(providerValue);

  if (provider === 'chatgpt') {
    return generateChatGptJson(prompt, systemInstruction);
  }

  if (provider === 'gemini') {
    return generateGeminiJson(prompt, systemInstruction);
  }

  return generateDeepseekJson(prompt, systemInstruction);
}

export async function generateProviderText(
  providerValue: WordGenerationProvider,
  prompt: string,
  systemInstruction: string
) {
  const provider = normalizeWordGenerationProvider(providerValue);

  if (provider === 'chatgpt') {
    return generateChatGptText(prompt, systemInstruction);
  }

  if (provider === 'gemini') {
    return generateGeminiText(prompt, systemInstruction);
  }

  return generateDeepseekText(prompt, systemInstruction);
}

export async function generateWordLemmaDeepseek(
  surface: string,
  sentence: string,
  provider: WordGenerationProvider = 'deepseek'
): Promise<string> {
  const prompt = `
당신은 일본어 형태소 분석 전문가입니다.
아래 문장에서 사용된 단어 형태의 문맥상 올바른 사전 기본형(辞書形 / lemma)만 판별하세요.

문장: '${sentence}'
문장에 실제 나온 형태(surface): '${surface}'

### [출력 스키마]
{
  "lemma": "사전 기본형"
}

### [지침]
1. 동사는 문맥에 맞는 사전형(辞書形)으로 작성하세요. 예: 食べました -> 食べる, 行って -> 行く.
2. 형용사는 기본형으로 작성하세요. 예: おいしかった -> おいしい, 静かに -> 静か.
3. 명사와 가타카나 외래어는 원형 표기를 유지하세요.
4. 단어 뜻, 품사, 활용형 등 다른 정보는 생성하지 마세요.
`;

  const rawData = await generateProviderJson(
    provider,
    prompt,
    "일본어 형태소 분석 전문가로서 JSON 형식으로만 응답하세요."
  );
  const lemma = typeof rawData?.lemma === 'string'
    ? rawData.lemma.trim()
    : '';

  if (!lemma) {
    throw new Error('AI가 유효한 단어 기본형을 반환하지 않았습니다.');
  }

  return lemma;
}

/**
 * AI API를 사용하여 일본어 단어 정보를 생성합니다.
 * @param word 분석할 일본어 단어
 * @returns 생성된 단어 정보 객체
 */
export async function generateWordInfoDeepseek(
  word: string,
  context: WordInfoGenerationContext = {},
  provider: WordGenerationProvider = 'deepseek'
): Promise<WordInfo> {
  const surface = context.surface?.trim();
  const contextSentences = Array.from(
    new Set(
      [
        ...(Array.isArray(context.sentences) ? context.sentences : []),
        ...(context.sentence ? [context.sentence] : []),
      ]
        .map((s) => String(s || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 3);
  const expectedPos = Array.from(new Set([
    ...(Array.isArray(context.expectedPos) ? normalizePosList(context.expectedPos) : []),
    ...inferExpectedPosFromSurface(word, surface),
  ]));
  const prompt = `
당신은 일본어 교육 전문가입니다. 단어 '${word}'에 대한 사전 데이터를 JSON으로 생성하세요.
${contextSentences.length > 0 ? `문장 문맥(sentences): ${JSON.stringify(contextSentences)}` : ''}
${surface ? `문장에 실제 나온 형태(surface): '${surface}'` : ''}
${expectedPos.length > 0 ? `문장 내 품사 후보(expectedPos): ${JSON.stringify(expectedPos)}` : ''}

### [출력 스키마]
{
  "word": "원형 표기 (한자 포함 사전 기본형)",
  "reading": "순수 히라가나 또는 가타카나 읽기 (예: たべる, コーヒー)",
  "romaji": "소문자 헵번식 로마자 표기 (예: taberu, koohii, kaigi)",
  "jlpt_level": "N5" | "N4" | "N3" | "N2" | "N1" | null,
  "pos": ["품사"],
  "meaning_ko": { "품사": ["한국어 뜻"] },
  "meaning_en": { "품사": ["영어 뜻"] },
  "difficulty": 2,
  "conjugations": {
    "group": "godan" | "ichidan" | "irregular" | "i-adj" | "na-adj",
    "dictionary": "사전형",
    "polite": "정중형(ます/です형)",
    "te": "て형",
    "past": "た형/과거형",
    "negative": "ない형/부정형",
    "past_negative": "과거 부정형",
    "potential": "가능형 (동사만)",
    "volitional": "의지형 (동사만)",
    "passive": "수동형 (동사만)",
    "causative": "사역형 (동사만)"
  },
  "kanji_info": {
    "한자1자": { "meaning_ko": "한국어 훈/뜻", "meaning_en": "English kanji meaning", "onyomi": "음독(가타카나)", "kunyomi": "훈독(히라가나)" }
  }
}

### [지침]
1. 문장 문맥(sentences)이 주어지면 동형이의어(예: 開く あく/ひらく, 辛い からい/つらい, 行く/行う 등)는 반드시 해당 문맥에 맞는 reading·romaji·뜻으로 판별하세요.
2. reading은 한자·괄호·부가 설명 없이 순수 히라가나 또는 가타카나로만 작성하세요.
3. romaji는 소문자 헵번식 로마자로 작성하세요(예: taberu, koohii, kaigi).
4. meaning_ko와 meaning_en은 품사별 핵심 뜻 1~3개를 배열로 간결하게 작성하고, 원어(일본어) 및 불필요한 괄호 설명은 제거하세요.
5. pos 값은 반드시 다음 중 하나 이상만 사용하세요: ${PROMPT_POS_LIST}. 조사는 "particle", 조동사는 "auxiliary", 관용 표현/인사구는 "expr", 수사는 "num"을 사용하세요.
6. expectedPos는 문장 속 쓰임에 대한 참고 정보입니다. 자연스러운 경우 pos 배열 앞쪽에 배치하고, 주요 품사가 여러 개면 함께 포함하세요.
7. meaning_ko와 meaning_en은 pos 배열의 각 품사를 키로 빠짐없이 작성하세요.
8. conjugations 규칙:
   - 동사(group: godan / ichidan / irregular): group, dictionary, polite, te, past, negative, past_negative, potential, volitional, passive, causative 키를 채우세요.
   - 형용사(group: i-adj / na-adj): group, dictionary, polite, te, past, negative, past_negative 키만 채우세요.
   - 그 외 품사(명사·부사 등): 빈 객체 {}로 반환하세요.
9. kanji_info는 단어에 한자가 포함된 경우 각 한자 1자씩 { "meaning_ko", "meaning_en", "onyomi", "kunyomi" }로 작성하고, 가나/외래어만 있으면 빈 객체 {}로 반환하세요.
10. jlpt_level은 "N5", "N4", "N3", "N2", "N1" 중 하나(해당 없으면 null)로 작성하세요.
11. difficulty는 jlpt_level과 반드시 일치시키세요(jlpt_level이 null이면 1: 입문, N5=2, N4=3, N3=4, N2=5, N1=6).
12. 인사말이나 설명 없이 JSON만 반환하세요.
`;

  try {
    const rawData = await generateProviderJson(
      provider,
      prompt,
      "일본어 교육 전문가로서 JSON 형식으로만 응답하세요."
    );

    if (rawData.conjugations && typeof rawData.conjugations === 'object') {
      rawData.conjugations = normalizeWordConjugations(rawData.conjugations);
    }

    if (rawData.declensions && typeof rawData.declensions === 'object') {
      const isEmpty = Object.values(rawData.declensions).every(v => v === "" || v === null);
      if (isEmpty) {
        rawData.declensions = {};
      }
    }

    return rawData as WordInfo;
  } catch (error) {
    console.error(`Error generating word info for ${word}:`, error);
    return {
      word,
      pos: [],
      meaning_ko: {},
      meaning_en: {},
      gender: null,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

export async function generateWordInfosDeepseek(
  requests: WordInfoGenerationRequest[],
  provider: WordGenerationProvider = 'deepseek'
): Promise<Map<string, WordInfo>> {
  const normalizedRequests = requests
    .map(({ lemma, context = {} }) => {
      const normalizedLemma = lemma.trim();
      const surface = context.surface?.trim();
      const expectedPos = Array.from(new Set([
        ...(Array.isArray(context.expectedPos) ? normalizePosList(context.expectedPos) : []),
        ...inferExpectedPosFromSurface(normalizedLemma, surface),
      ]));

      const contextSentences = Array.from(
        new Set(
          [
            ...(Array.isArray(context.sentences) ? context.sentences : []),
            ...(context.sentence ? [context.sentence] : []),
          ]
            .map((s) => String(s || '').trim())
            .filter(Boolean)
        )
      ).slice(0, 3);

      return {
        lemma: normalizedLemma,
        surface: surface || undefined,
        expectedPos,
        sentences: contextSentences.length > 0 ? contextSentences : undefined,
      };
    })
    .filter(request => request.lemma);

  if (normalizedRequests.length === 0) {
    return new Map();
  }

  const prompt = `
당신은 일본어 교육 전문가입니다. 아래 단어들의 사전 데이터를 JSON으로 생성하세요.

### [입력]
${JSON.stringify(normalizedRequests, null, 2)}

### [출력 스키마]
{
  "results": [
    {
      "lemma": "입력으로 받은 lemma를 그대로 반환",
      "word": "원형 표기 (한자 포함 사전 기본형)",
      "reading": "순수 히라가나 또는 가타카나 읽기 (예: たべる, コーヒー)",
      "romaji": "소문자 헵번식 로마자 표기 (예: taberu, koohii, kaigi)",
      "jlpt_level": "N5" | "N4" | "N3" | "N2" | "N1" | null,
      "pos": ["품사"],
      "meaning_ko": { "품사": ["한국어 뜻"] },
      "meaning_en": { "품사": ["영어 뜻"] },
      "difficulty": 2,
      "conjugations": {
        "group": "godan" | "ichidan" | "irregular" | "i-adj" | "na-adj",
        "dictionary": "사전형",
        "polite": "정중형(ます/です형)",
        "te": "て형",
        "past": "た형/과거형",
        "negative": "ない형/부정형",
        "past_negative": "과거 부정형",
        "potential": "가능형 (동사만)",
        "volitional": "의지형 (동사만)",
        "passive": "수동형 (동사만)",
        "causative": "사역형 (동사만)"
      },
      "kanji_info": {
        "한자1자": { "meaning_ko": "한국어 훈/뜻", "meaning_en": "English kanji meaning", "onyomi": "음독(가타카나)", "kunyomi": "훈독(히라가나)" }
      }
    }
  ]
}

### [지침]
1. 입력의 모든 lemma에 대해 결과를 하나씩 반환하고 lemma 값은 입력값을 그대로 사용하세요.
2. 문장 문맥(sentences)이 주어지면 동형이의어(예: 開く あく/ひらく, 辛い からい/つらい, 行く/行う 등)는 반드시 해당 문맥에 맞는 reading·romaji·뜻으로 판별하세요.
3. reading은 한자·괄호·부가 설명 없이 순수 히라가나 또는 가타카나로만 작성하세요.
4. romaji는 소문자 헵번식 로마자로 작성하세요(예: taberu, koohii, kaigi).
5. meaning_ko와 meaning_en은 품사별 핵심 뜻 1~3개를 배열로 간결하게 작성하고, 원어(일본어) 및 불필요한 괄호 설명은 제거하세요.
6. pos 값은 ${PROMPT_POS_LIST} 중 하나 이상만 사용하세요. 조사는 "particle", 조동사는 "auxiliary", 관용 표현/인사구는 "expr", 수사는 "num"을 사용하세요.
7. expectedPos는 문장 속 쓰임에 대한 참고 정보이며 자연스러운 경우 pos 배열 앞쪽에 배치하세요.
8. meaning_ko와 meaning_en은 pos 배열의 각 품사를 키로 빠짐없이 작성하세요.
9. conjugations 규칙:
   - 동사(group: godan / ichidan / irregular): group, dictionary, polite, te, past, negative, past_negative, potential, volitional, passive, causative 키를 채우세요.
   - 형용사(group: i-adj / na-adj): group, dictionary, polite, te, past, negative, past_negative 키만 채우세요.
   - 그 외 품사(명사·부사 등): 빈 객체 {}로 반환하세요.
10. kanji_info는 단어에 한자가 포함된 경우 각 한자 1자씩 { "meaning_ko", "meaning_en", "onyomi", "kunyomi" }로 작성하고, 가나/외래어만 있으면 빈 객체 {}로 반환하세요.
11. jlpt_level은 "N5", "N4", "N3", "N2", "N1" 중 하나(해당 없으면 null)로 작성하세요.
12. difficulty는 jlpt_level과 반드시 일치시키세요(jlpt_level이 null이면 1: 입문, N5=2, N4=3, N3=4, N2=5, N1=6).
13. 인사말이나 설명 없이 JSON만 반환하세요.
`;

  try {
    const rawData = await generateProviderJson(
      provider,
      prompt,
      "일본어 교육 전문가로서 JSON 형식으로만 응답하세요."
    );
    const rows = Array.isArray(rawData.results) ? rawData.results : [];
    const requestedLemmaByKey = new Map(
      normalizedRequests.map(request => [request.lemma.toLowerCase(), request.lemma])
    );
    const results = new Map<string, WordInfo>();

    for (const row of rows) {
      const rawLemma = String(row?.lemma || '').trim();
      const canonicalLemma = requestedLemmaByKey.get(rawLemma.toLowerCase());
      if (!canonicalLemma) continue;

      if (row.conjugations && typeof row.conjugations === 'object') {
        row.conjugations = normalizeWordConjugations(row.conjugations);
      }

      if (row.declensions && typeof row.declensions === 'object') {
        const isEmpty = Object.values(row.declensions).every(value => value === '' || value === null);
        if (isEmpty) row.declensions = {};
      }

      results.set(canonicalLemma, {
        ...row,
        word: String(row.word || canonicalLemma).trim(),
      } as WordInfo);
    }

    return results;
  } catch (error) {
    console.error('Error generating word info batch:', error);
    return new Map();
  }
}

export async function generateSentenceWordCandidatesDeepseek(
  items: { index: number; sentence: string }[],
  provider: WordGenerationProvider = 'deepseek'
): Promise<SentenceWordExtractionResult[]> {
  const prompt = `
당신은 일본어 형태소 분석 및 어휘 선별 전문가입니다.
아래 일본어 문장들에서 학습 가치가 있는 주요 단어를 추출하고, 각 단어의 사전 기본형(辞書形 / lemma)을 찾으세요.

### [입력]
${JSON.stringify(items, null, 2)}

### [출력 스키마]
반드시 아래 JSON 객체 형식으로만 응답하세요.
{
  "results": [
    {
      "index": 0,
      "words": [
        { "surface": "문장에 실제 나온 형태", "lemma": "사전 기본형", "pos": ["품사"] }
      ],
      "excludedWords": ["제외한 조사/조동사/접속사/기초 불용어"]
    }
  ]
}

### [지침]
1. 동사는 사전형(辞書形)으로 작성하세요. 예: 飲みます -> 飲む, 食べて -> 食べる.
2. 형용사는 기본형으로 작성하세요. 예: おいしかったです -> おいしい, 静かな -> 静か.
3. 고유한 의미를 형성하는 복합 명사/관용 표현(예: お願いします, 気をつける)은 하나의 lemma로 추출하세요.
4. 기본 단독 조사(は, が, を, に, で, の, と, も 등), 정중 조동사(です, ます), 사람 이름처럼 단독 학습 가치가 낮은 항목은 excludedWords에 넣으세요. 단, 문법 표현으로서 학습 가치가 있는 복합 조사/문법 조동사(예: について, ために, たい)나 관용 표현(예: お願いします, 気をつける)은 "particle", "auxiliary", "expr" 품사로 추출할 수 있습니다.
5. pos 값은 ${PROMPT_POS_LIST} 중에서 고르세요. 조사는 "particle", 조동사는 "auxiliary", 관용 표현/인사구는 "expr", 수사는 "num"을 사용하세요.
6. 중복 lemma는 같은 문장 안에서 한 번만 포함하되 surface는 대표 사용형을 유지하세요.
7. 인사말이나 설명 없이 JSON만 반환하세요.
`;

  const rawData = await generateProviderJson(
    provider,
    prompt,
    "일본어 형태소 분석 전문가로서 JSON 형식으로만 응답하세요."
  );
  const results = Array.isArray(rawData.results) ? rawData.results : [];

  return results.map((row: any) => {
    const seen = new Set<string>();
    const words = Array.isArray(row.words) ? row.words : [];

    return {
      index: Number(row.index),
      words: words
        .map((word: any) => ({
          surface: String(word.surface || '').trim(),
          lemma: String(word.lemma || '').trim(),
          pos: Array.isArray(word.pos) ? word.pos.map((pos: unknown) => String(pos)) : undefined,
        }))
        .filter((word: SentenceWordCandidate) => {
          if (!word.surface || !word.lemma || seen.has(word.lemma)) {
            return false;
          }

          seen.add(word.lemma);
          return true;
        }),
      excludedWords: Array.isArray(row.excludedWords)
        ? row.excludedWords.map((word: unknown) => String(word).trim()).filter(Boolean)
        : [],
    };
  }).filter((row: SentenceWordExtractionResult) => Number.isInteger(row.index));
}

function normalizeWordConjugations(rawConjugations: Record<string, unknown>): Record<string, unknown> {
  const japaneseKeys = [
    'group', 'dictionary', 'polite', 'te', 'past', 'negative',
    'past_negative', 'potential', 'volitional', 'passive', 'causative',
  ];
  const hasJapaneseShape = japaneseKeys.some((key) => typeof rawConjugations[key] === 'string');

  if (hasJapaneseShape) {
    const normalized: Record<string, string> = {};
    for (const key of japaneseKeys) {
      const value = rawConjugations[key];
      if (typeof value === 'string' && value.trim()) {
        normalized[key] = value.trim();
      }
    }
    return normalized;
  }

  const normalizedConjugations: Record<string, Record<string, string>> = {};
  for (const tense of Object.keys(rawConjugations)) {
    normalizedConjugations[tense] = normalizeConjugations(rawConjugations[tense]);
  }
  return normalizedConjugations;
}

/**
 * 다양한 형태의 동사 변화 응답을 표준 {s1, s2, s3, p1, p2, p3} 형식으로 변환합니다.
 */
function normalizeConjugations(val: any): Record<string, string> {
  const keys = ['s1', 's2', 's3', 'p1', 'p2', 'p3'];
  const result: Record<string, string> = {};

  if (Array.isArray(val)) {
    // [s1, s2, s3, p1, p2, p3] 또는 [[s1, s2, s3], [p1, p2, p3]] 형태인 경우
    const flat = val.flat();
    keys.forEach((key, i) => {
      result[key] = flat[i] || "";
    });
  } else if (typeof val === 'object' && val !== null) {
    // 객체인 경우 (이미 s1~p3거나 yo~ustedes인 경우 대응)
    const personMap: Record<string, string> = {
      'yo': 's1', 'tú': 's2', 'tu': 's2', 'él': 's3', 'el': 's3', 'ella': 's3', 'usted': 's3',
      'nosotros': 'p1', 'nosotras': 'p1', 'vosotros': 'p2', 'vosotras': 'p2',
      'ellos': 'p3', 'ellas': 'p3', 'ustedes': 'p3'
    };

    Object.entries(val).forEach(([k, v]) => {
      const normalizedKey = personMap[k.toLowerCase()] || k.toLowerCase();
      if (keys.includes(normalizedKey)) {
        result[normalizedKey] = String(v);
      }
    });
  } else if (typeof val === 'string') {
    // "como, comes, come..." 형태인 경우
    const parts = val.split(',').map(s => s.trim());
    keys.forEach((key, i) => {
      result[key] = parts[i] || "";
    });
  }

  // 누락된 키 보정
  keys.forEach(k => { if (!result[k]) result[k] = ""; });

  // 만약 모든 값이 비어있다면 빈 객체 반환
  if (Object.values(result).every(v => v === "")) {
    return {};
  }

  return result;
}

import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import {
  generateSentenceWordCandidatesDeepseek,
  generateWordInfoDeepseek,
  generateWordInfosDeepseek,
  getDefaultWordGenerationProvider,
  normalizeWordGenerationProvider,
  SentenceWordExtractionResult,
  WordGenerationProvider,
  WordInfo
} from '@/lib/generator';
import {
  filterExcludedCandidates,
  normalizeWordKey,
  normalizeWordText,
  toWordJsonEntry,
  type WordJsonEntry,
} from '@/lib/admin/bundle-word-data';
import { createAdminClient } from '@/lib/supabase/admin';

type BundleWordDataItem = {
  index: number;
  sentence: string;
};

const SENTENCE_EXTRACTION_BATCH_SIZE = 3;
const WORD_INFO_BATCH_SIZE = 4;
const MAX_CONCURRENT_AI_BATCHES = 2;
const AI_RETRY_DELAY_MS = 500;

async function fetchExistingWords(lemmas: string[], langCode: string) {
  if (lemmas.length === 0) {
    return new Map<string, any>();
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('words')
    .select('*')
    .eq('lang_code', langCode)
    .in('word', lemmas);

  if (error) {
    throw new Error(`기존 단어 조회 실패: ${error.message}`);
  }

  return new Map((data || []).map((row: any) => [normalizeWordKey(row.word), row]));
}

function chunkItems<T>(items: T[], size: number) {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T) => Promise<R>
) {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex++;
      results[currentIndex] = await mapper(items[currentIndex]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  );
  return results;
}

function wait(milliseconds: number) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function extractSentencesWithRetry(
  items: BundleWordDataItem[],
  modelProvider: WordGenerationProvider
) {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await generateSentenceWordCandidatesDeepseek(items, modelProvider);
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await wait(AI_RETRY_DELAY_MS);
      }
    }
  }

  throw lastError;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAppUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const isAdminUser = await isSuperAdmin({ userId: user.id, email: user.email ?? null });
    if (!isAdminUser) {
      return NextResponse.json({ error: '권한이 없습니다.' }, { status: 403 });
    }

    const body = await request.json();
    const items = Array.isArray(body.items) ? body.items as BundleWordDataItem[] : [];
    const langCode = typeof body.langCode === 'string' && body.langCode.trim()
      ? body.langCode.trim()
      : 'ja';
    const modelProvider = normalizeWordGenerationProvider(
      body.modelProvider ?? getDefaultWordGenerationProvider()
    );

    const validItems = items
      .map((item) => ({
        index: Number(item.index),
        sentence: String(item.sentence || '').trim(),
      }))
      .filter((item) => Number.isInteger(item.index) && item.sentence);

    if (validItems.length === 0) {
      return NextResponse.json({ error: '분석할 문장이 없습니다.' }, { status: 400 });
    }

    const extractionBatches = chunkItems(validItems, SENTENCE_EXTRACTION_BATCH_SIZE);
    const batchExtractionResults = await mapWithConcurrency(
      extractionBatches,
      MAX_CONCURRENT_AI_BATCHES,
      async batch => {
        try {
          return await extractSentencesWithRetry(batch, modelProvider);
        } catch (error) {
          console.error('문장 단어 추출 배치 실패:', error);
          return [];
        }
      }
    );
    const requestedItemByIndex = new Map(validItems.map(item => [item.index, item]));
    const extractionResultByIndex = new Map<number, SentenceWordExtractionResult>();

    for (const result of batchExtractionResults.flat()) {
      if (
        requestedItemByIndex.has(result.index) &&
        !extractionResultByIndex.has(result.index)
      ) {
        extractionResultByIndex.set(result.index, result);
      }
    }

    const missingExtractionItems = validItems.filter(
      item => !extractionResultByIndex.has(item.index)
    );
    const fallbackExtractionResults = await mapWithConcurrency(
      missingExtractionItems,
      MAX_CONCURRENT_AI_BATCHES,
      async item => {
        try {
          const results = await extractSentencesWithRetry([item], modelProvider);
          return results.find(result => result.index === item.index) || null;
        } catch (error) {
          console.error(`문장 ${item.index} 단어 추출 재시도 실패:`, error);
          return null;
        }
      }
    );

    for (const result of fallbackExtractionResults) {
      if (result && !extractionResultByIndex.has(result.index)) {
        extractionResultByIndex.set(result.index, result);
      }
    }

    const failedExtractionIndexes = new Set(
      validItems
        .filter(item => !extractionResultByIndex.has(item.index))
        .map(item => item.index)
    );
    const sentenceByIndex = new Map(validItems.map((item) => [item.index, item.sentence]));
    const extractionResults = Array.from(extractionResultByIndex.values()).map((result) =>
      filterExcludedCandidates(result, sentenceByIndex.get(result.index) || '', langCode)
    );
    const filteredExtractionResultByIndex = new Map(
      extractionResults.map(result => [result.index, result])
    );
    const lemmaByKey = new Map<string, string>();
    const generationContextByLemmaKey = new Map<
      string,
      { surface?: string; expectedPos?: string[]; sentence?: string; sentences: string[] }
    >();

    for (const result of extractionResults) {
      const sentenceText = sentenceByIndex.get(result.index) || undefined;
      for (const word of result.words) {
        const lemma = normalizeWordText(word.lemma);
        const lemmaKey = normalizeWordKey(lemma);
        if (lemma && lemmaKey) {
          if (!lemmaByKey.has(lemmaKey)) {
            lemmaByKey.set(lemmaKey, lemma);
          }
          const existingContext = generationContextByLemmaKey.get(lemmaKey);
          if (!existingContext) {
            generationContextByLemmaKey.set(lemmaKey, {
              surface: word.surface,
              expectedPos: word.pos,
              sentence: sentenceText,
              sentences: sentenceText ? [sentenceText] : [],
            });
          } else if (
            sentenceText &&
            existingContext.sentences.length < 3 &&
            !existingContext.sentences.includes(sentenceText)
          ) {
            existingContext.sentences.push(sentenceText);
          }
        }
      }
    }

    const allLemmas = Array.from(lemmaByKey.values());
    const existingWords = await fetchExistingWords(allLemmas, langCode);
    const generatedWords = new Map<string, WordInfo>();
    const missingLemmas = Array.from(lemmaByKey.entries())
      .filter(([lemmaKey]) => !existingWords.has(lemmaKey))
      .map(([, lemma]) => lemma);

    const wordInfoBatches = chunkItems(missingLemmas, WORD_INFO_BATCH_SIZE);
    const generatedWordBatches = await mapWithConcurrency(
      wordInfoBatches,
      MAX_CONCURRENT_AI_BATCHES,
      batch => generateWordInfosDeepseek(
        batch.map(lemma => ({
          lemma,
          context: generationContextByLemmaKey.get(normalizeWordKey(lemma)),
        })),
        modelProvider
      )
    );

    for (const generatedWordBatch of generatedWordBatches) {
      for (const [lemma, wordInfo] of generatedWordBatch) {
        generatedWords.set(normalizeWordKey(lemma), wordInfo);
      }
    }

    const unresolvedLemmas = missingLemmas.filter(lemma => !generatedWords.has(normalizeWordKey(lemma)));
    const fallbackResults = await mapWithConcurrency(
      unresolvedLemmas,
      MAX_CONCURRENT_AI_BATCHES,
      async lemma => ({
        lemma,
        wordInfo: await generateWordInfoDeepseek(
          lemma,
          generationContextByLemmaKey.get(normalizeWordKey(lemma)),
          modelProvider
        ),
      })
    );

    for (const { lemma, wordInfo } of fallbackResults) {
      if (!wordInfo.error) {
        generatedWords.set(normalizeWordKey(lemma), wordInfo);
      }
    }

    const results = validItems.map((item) => {
      const result = filteredExtractionResultByIndex.get(item.index);
      if (!result || failedExtractionIndexes.has(item.index)) {
        return {
          index: item.index,
          status: 'partial',
          existingWords: [],
          generatedWords: [],
          failedWords: [],
          excludedWords: [],
          error: '문장 단어 분석에 실패했습니다. 해당 문장만 다시 시도해주세요.',
          wordJson: { words: {} },
        };
      }

      const wordsJson: Record<string, WordJsonEntry> = {};
      const existing: string[] = [];
      const generated: string[] = [];
      const failed: string[] = [];

      for (const candidate of result.words) {
        const surface = normalizeWordText(candidate.surface);
        const lemma = normalizeWordText(candidate.lemma);
        const lemmaKey = normalizeWordKey(lemma);
        if (!surface || !lemma) continue;

        const existingWord = existingWords.get(lemmaKey);
        const generatedWord = generatedWords.get(lemmaKey);

        if (existingWord) {
          existing.push(lemma);
          wordsJson[surface] = toWordJsonEntry(existingWord, lemma);
        } else if (generatedWord) {
          generated.push(lemma);
          wordsJson[surface] = toWordJsonEntry(generatedWord, lemma);
        } else {
          failed.push(lemma);
        }
      }

      return {
        index: result.index,
        status: failed.length > 0 ? 'partial' : 'completed',
        existingWords: existing,
        generatedWords: generated,
        failedWords: failed,
        excludedWords: result.excludedWords,
        error: null,
        wordJson: { words: wordsJson },
      };
    });

    return NextResponse.json({ modelProvider, results });
  } catch (error) {
    console.error('번들 단어 데이터 자동 생성 오류:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.'
    }, { status: 500 });
  }
}

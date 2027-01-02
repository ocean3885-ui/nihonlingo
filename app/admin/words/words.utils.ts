import { formatPosLabel, normalizePosCode } from '@/lib/words/pos';
import { DIFFICULTY_OPTIONS } from './words.constants';

export function formatDifficulty(difficulty?: number, jlptLevel?: string | null): string {
  const normalizedJlpt = typeof jlptLevel === 'string' ? jlptLevel.trim() : '';
  if (normalizedJlpt) return normalizedJlpt;
  return DIFFICULTY_OPTIONS.find((option) => option.value === difficulty)?.label
    ?? `Level ${difficulty ?? 1}`;
}

export function formatPOS(pos: string): string {
  return formatPosLabel(pos, 'ko');
}

export function getCanonicalPOS(pos: string): string {
  return normalizePosCode(pos) ?? pos.toLowerCase().trim();
}

export function getMeaningDisplay(meaning: unknown): string {
  if (!meaning) return '-';

  if (typeof meaning === 'string') {
    try {
      return getMeaningDisplay(JSON.parse(meaning));
    } catch {
      return meaning;
    }
  }

  if (typeof meaning === 'object') {
    const values = meaning as Record<string, unknown>;
    const value = values.ko || values.en || Object.values(values)[0];
    if (Array.isArray(value)) return String(value[0] || '-');
    if (typeof value === 'string') return value;
  }

  return '-';
}

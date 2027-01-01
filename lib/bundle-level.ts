export type BundleLevelLanguage = 'ko' | 'en';

export type BundleLevelDisplay = {
  value: number;
  code: string;
  label: string;
  shortLabel: string;
};

const bundleLevelMap: Record<number, Record<BundleLevelLanguage, Omit<BundleLevelDisplay, 'value'>>> = {
  1: {
    ko: { code: 'Beginner', label: '입문', shortLabel: '입문' },
    en: { code: 'Beginner', label: 'Beginner', shortLabel: 'Beginner' },
  },
  2: {
    ko: { code: 'N5', label: 'N5 초급', shortLabel: 'N5' },
    en: { code: 'N5', label: 'N5 Beginner', shortLabel: 'N5' },
  },
  3: {
    ko: { code: 'N4', label: 'N4 초중급', shortLabel: 'N4' },
    en: { code: 'N4', label: 'N4 Elementary', shortLabel: 'N4' },
  },
  4: {
    ko: { code: 'N3', label: 'N3 중급', shortLabel: 'N3' },
    en: { code: 'N3', label: 'N3 Intermediate', shortLabel: 'N3' },
  },
  5: {
    ko: { code: 'N2', label: 'N2 중상급', shortLabel: 'N2' },
    en: { code: 'N2', label: 'N2 Upper Intermediate', shortLabel: 'N2' },
  },
  6: {
    ko: { code: 'N1', label: 'N1 고급', shortLabel: 'N1' },
    en: { code: 'N1', label: 'N1 Advanced', shortLabel: 'N1' },
  },
};

export const bundleLevelOptions = Object.entries(bundleLevelMap).map(([value, labels]) => ({
  value: Number(value),
  ...labels.ko,
}));

export function getBundleLevelDisplay(
  level: number | null | undefined,
  language: BundleLevelLanguage = 'ko'
): BundleLevelDisplay {
  const value = Number(level);
  const normalizedValue = Number.isFinite(value) && value > 0 ? value : 1;
  const display = bundleLevelMap[normalizedValue]?.[language];

  if (display) {
    return {
      value: normalizedValue,
      ...display,
    };
  }

  const fallbackLabel = language === 'ko' ? `미정 레벨 ${normalizedValue}` : `Unknown level ${normalizedValue}`;

  return {
    value: normalizedValue,
    code: `Level ${normalizedValue}`,
    label: fallbackLabel,
    shortLabel: `Level ${normalizedValue}`,
  };
}

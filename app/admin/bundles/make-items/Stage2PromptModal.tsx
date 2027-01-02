'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RotateCcw, Save, X } from 'lucide-react';
import { STAGE2_PROMPT_PLACEHOLDERS } from '@/lib/admin/bundle-items-pipeline';

interface Stage2PromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPrompt: string;
  customPrompt: string | null;
  onSaved: (nextCustomPrompt: string | null) => void;
}

export default function Stage2PromptModal({
  isOpen,
  onClose,
  defaultPrompt,
  customPrompt,
  onSaved,
}: Stage2PromptModalProps) {
  const [draft, setDraft] = useState(customPrompt ?? defaultPrompt);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(customPrompt ?? defaultPrompt);
      setError(null);
      setCopiedToken(null);
    }
  }, [isOpen, customPrompt, defaultPrompt]);

  if (!isOpen) return null;

  const isCustomized = Boolean(customPrompt);
  const isAtDefault = draft.trim() === defaultPrompt.trim();
  const isMissingItemsToken = !draft.includes('{{ITEMS_JSON}}');

  const handleCopy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken(token);
      window.setTimeout(() => {
        setCopiedToken((cur) => (cur === token ? null : cur));
      }, 1400);
    } catch {
      setError('클립보드에 복사하지 못했습니다.');
    }
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/bundles/make-items/stage2-prompt', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: draft }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || '2단계 프롬프트 저장에 실패했습니다.');
      }

      onSaved(typeof data?.customPrompt === 'string' ? data.customPrompt : null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '프롬프트 저장 중 오류가 발생했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-editorial-ink/60 p-2 sm:p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage2-prompt-modal-title"
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface shadow-2xl dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
      >
        <div className="flex items-start justify-between gap-4 border-b border-editorial-border bg-editorial-surfaceLow px-5 py-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="stage2-prompt-modal-title"
                className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk"
              >
                2단계 학습 데이터 가공 프롬프트
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 font-sans text-[11px] font-semibold ${
                  isCustomized
                    ? 'bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk'
                    : 'border border-editorial-border/80 bg-editorial-surface text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
                }`}
              >
                {isCustomized ? '커스텀 적용 중' : '기본 프롬프트'}
              </span>
            </div>
            <p className="mt-1 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              2단계는 문장 가공·정합성 검증용 공통 프롬프트 1개만 유지합니다. 기본값과 같거나 비워 두고 저장하면 복원됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-editorial-inkMuted transition-colors hover:bg-editorial-surfaceMid hover:text-editorial-ink disabled:opacity-50 dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh dark:hover:text-editorial-darkInk"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
          <div className="rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow/80 p-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
            <p className="mb-2 font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              치환 변수 (클릭하면 복사)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STAGE2_PROMPT_PLACEHOLDERS.map((item) => (
                <button
                  key={item.token}
                  type="button"
                  onClick={() => void handleCopy(item.token)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-2.5 py-1 text-[11px] transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
                >
                  <code className="font-mono font-semibold text-editorial-ink dark:text-editorial-darkInk">
                    {copiedToken === item.token ? '복사됨!' : item.token}
                  </code>
                  <span className="font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    {item.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {isMissingItemsToken && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 font-sans text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <code className="font-mono font-semibold">{'{{ITEMS_JSON}}'}</code> 변수가 빠져 있습니다. 실행 시 입력 문장 목록이 자동으로 맨 아래에 덧붙여집니다.
              </span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 font-sans text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setError(null);
            }}
            spellCheck={false}
            className="min-h-[240px] sm:min-h-[360px] w-full resize-y rounded-lg border border-editorial-border bg-editorial-surfaceLow p-3.5 font-mono text-xs leading-relaxed text-editorial-ink outline-none focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLowest dark:text-editorial-darkInk"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-editorial-border bg-editorial-surfaceLow px-4 py-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow sm:px-6 sm:py-3.5">
          <button
            type="button"
            onClick={() => setDraft(defaultPrompt)}
            disabled={isSaving || isAtDefault}
            className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-4 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            기본값으로 복원
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-full border border-editorial-border bg-editorial-surface px-4 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
            >
              취소
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-full bg-editorial-primary px-5 py-1.5 font-sans text-xs font-semibold text-white hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              저장
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

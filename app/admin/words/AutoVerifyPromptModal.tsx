'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Loader2, RotateCcw, Save, X } from 'lucide-react';
import { AUTO_VERIFY_PROMPT_PLACEHOLDERS } from '@/lib/words/auto-verify';

interface AutoVerifyPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPrompt: string;
  customPrompt: string | null;
  onSaved: (nextCustomPrompt: string | null) => void;
}

export default function AutoVerifyPromptModal({
  isOpen,
  onClose,
  defaultPrompt,
  customPrompt,
  onSaved,
}: AutoVerifyPromptModalProps) {
  const [draft, setDraft] = useState(customPrompt ?? defaultPrompt);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(customPrompt ?? defaultPrompt);
      setError(null);
      setCopiedKey(null);
    }
  }, [isOpen, customPrompt, defaultPrompt]);

  if (!isOpen) return null;

  const isCustomized = Boolean(customPrompt);
  const isAtDefault = draft.trim() === defaultPrompt.trim();
  const isMissingWordDataToken = !draft.includes('{{WORD_DATA_JSON}}');

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1600);
    } catch {
      setError('클립보드에 복사하지 못했습니다.');
    }
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/words/auto-verify/prompt', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: draft }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || '프롬프트 저장에 실패했습니다.');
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
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-editorial-ink/60 p-2 sm:p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auto-verify-prompt-modal-title"
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface shadow-2xl dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
      >
        <div className="flex items-start justify-between gap-4 border-b border-editorial-border bg-editorial-surfaceLow px-4 py-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="auto-verify-prompt-modal-title"
                className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk"
              >
                자동 검수 프롬프트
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
              수정 후 저장하면 자동 검수 실행 시 적용됩니다. 기본값과 같거나 비워 두고 저장하면 기본 프롬프트로 복원됩니다.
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
              {AUTO_VERIFY_PROMPT_PLACEHOLDERS.map((item) => (
                <button
                  key={item.token}
                  type="button"
                  onClick={() => void handleCopy(item.token, item.token)}
                  title={`${item.description} 복사`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-2.5 py-1 text-[11px] transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                >
                  <code className="font-mono font-semibold text-editorial-ink dark:text-editorial-darkInk">
                    {copiedKey === item.token ? '복사됨!' : item.token}
                  </code>
                  <span className="font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    {item.description}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {isMissingWordDataToken && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 font-sans text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <code className="font-mono font-semibold">{'{{WORD_DATA_JSON}}'}</code> 변수가 빠져 있습니다. 이대로 저장하면 검수 실행 시 프롬프트 맨 아래에 단어 데이터가 자동으로 덧붙여집니다.
              </span>
            </div>
          )}

          <textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setError(null);
            }}
            spellCheck={false}
            aria-label="자동 검수 프롬프트 내용"
            className="h-[240px] sm:h-[420px] w-full resize-none rounded-lg border border-editorial-border bg-editorial-darkSurfaceLowest p-4 font-mono text-xs leading-relaxed text-editorial-darkInk outline-none transition-colors focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50 sm:text-[13px]"
          />

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 font-sans text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-300">
              {error}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-editorial-border bg-editorial-surface px-4 py-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(defaultPrompt);
                setError(null);
              }}
              disabled={isSaving || isAtDefault}
              className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surfaceLow px-3.5 py-2 font-sans text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              기본값 복원
            </button>
            <button
              type="button"
              onClick={() => void handleCopy(draft, 'full')}
              disabled={isSaving || !draft.trim()}
              className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-3.5 py-2 font-sans text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
            >
              {copiedKey === 'full' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === 'full' ? '복사됨' : '복사'}
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-full border border-editorial-border bg-editorial-surface px-4 py-2 font-sans text-sm font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
            >
              취소
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-full bg-editorial-primary px-5 py-2 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
            >
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              저장
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

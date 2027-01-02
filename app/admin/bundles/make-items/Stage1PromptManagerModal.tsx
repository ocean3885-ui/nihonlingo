'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { STAGE1_PROMPT_PLACEHOLDERS } from '@/lib/admin/bundle-items-pipeline';

export interface Stage1PromptPreset {
  id: string;
  name: string;
  description: string;
  prompt: string;
  updatedAt: string | null;
}

interface Stage1PromptManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  categoryId: string;
  categoryName: string;
  defaultPrompt: string;
  presets: Stage1PromptPreset[];
  selectedPresetId: string;
  onPresetsChange: (nextPresets: Stage1PromptPreset[]) => void;
  onSelectPreset: (presetId: string) => void;
}

type EditorSelection = 'default' | 'new' | string;

export default function Stage1PromptManagerModal({
  isOpen,
  onClose,
  categoryId,
  categoryName,
  defaultPrompt,
  presets,
  selectedPresetId,
  onPresetsChange,
  onSelectPreset,
}: Stage1PromptManagerModalProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [activeKey, setActiveKey] = useState<EditorSelection>('default');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setCopiedToken(null);
    if (selectedPresetId) {
      const found = presets.find((p) => p.id === selectedPresetId);
      if (found) {
        setActiveKey(found.id);
        setName(found.name);
        setDescription(found.description);
        setPrompt(found.prompt);
        return;
      }
    }
    setActiveKey('default');
    setName('');
    setDescription('');
    setPrompt(defaultPrompt);
  }, [isOpen, selectedPresetId, presets, defaultPrompt]);

  if (!isOpen) return null;

  const isViewingDefault = activeKey === 'default';
  const isCreatingNew = activeKey === 'new';
  const isMissingExistingContext = !isViewingDefault && !prompt.includes('{{EXISTING_CONTEXT}}');

  const selectEditorItem = (key: EditorSelection) => {
    setError(null);
    setActiveKey(key);
    if (key === 'default') {
      setName('');
      setDescription('');
      setPrompt(defaultPrompt);
      return;
    }
    if (key === 'new') {
      setName('');
      setDescription('');
      setPrompt(defaultPrompt);
      return;
    }
    const found = presets.find((p) => p.id === key);
    if (found) {
      setName(found.name);
      setDescription(found.description);
      setPrompt(found.prompt);
    }
  };

  const handleDuplicate = (sourceName: string, sourceDescription: string, sourcePrompt: string) => {
    setError(null);
    setActiveKey('new');
    setName(sourceName ? `${sourceName} 복사본` : '새 버전');
    setDescription(sourceDescription);
    setPrompt(sourcePrompt);
  };

  const insertToken = async (token: string) => {
    const el = textareaRef.current;
    if (el && !isViewingDefault) {
      const start = el.selectionStart ?? prompt.length;
      const end = el.selectionEnd ?? prompt.length;
      const next = `${prompt.slice(0, start)}${token}${prompt.slice(end)}`;
      setPrompt(next);
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
    } else {
      try {
        await navigator.clipboard.writeText(token);
      } catch {
        // Ignore clipboard errors
      }
    }
    setCopiedToken(token);
    window.setTimeout(() => {
      setCopiedToken((cur) => (cur === token ? null : cur));
    }, 1200);
  };

  const handleSave = async (selectAfterSave: boolean) => {
    const trimmedName = name.trim();
    const trimmedPrompt = prompt.trim();
    if (!trimmedName) {
      setError('버전 이름을 입력해주세요.');
      return;
    }
    if (!trimmedPrompt) {
      setError('프롬프트 내용을 입력해주세요.');
      return;
    }

    setIsWorking(true);
    setError(null);
    try {
      const isCreate = isCreatingNew;
      const response = await fetch('/api/admin/bundles/make-items/stage1-prompts', {
        method: isCreate ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isCreate ? {} : { id: activeKey }),
          categoryId,
          name: trimmedName,
          description: description.trim(),
          prompt: trimmedPrompt,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || '프롬프트 저장에 실패했습니다.');
      }

      const savedPreset = data.preset as Stage1PromptPreset;
      const nextPresets = isCreate
        ? [savedPreset, ...presets]
        : presets.map((item) => (item.id === savedPreset.id ? savedPreset : item));
      onPresetsChange(nextPresets);
      setActiveKey(savedPreset.id);

      if (selectAfterSave) {
        onSelectPreset(savedPreset.id);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '프롬프트 저장 중 오류가 발생했습니다.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleDelete = async () => {
    if (isViewingDefault || isCreatingNew) return;
    const target = presets.find((p) => p.id === activeKey);
    if (!target) return;
    if (!window.confirm(`"${target.name}" 프롬프트 버전을 삭제할까요?`)) return;

    setIsWorking(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/bundles/make-items/stage1-prompts?id=${encodeURIComponent(target.id)}`,
        { method: 'DELETE' }
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || '프롬프트 삭제에 실패했습니다.');
      }

      const nextPresets = presets.filter((item) => item.id !== target.id);
      onPresetsChange(nextPresets);
      if (selectedPresetId === target.id) {
        onSelectPreset('');
      }
      selectEditorItem('default');
    } catch (err) {
      setError(err instanceof Error ? err.message : '프롬프트 삭제 중 오류가 발생했습니다.');
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-editorial-ink/60 p-2 sm:p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage1-prompt-manager-title"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface shadow-2xl dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-editorial-border bg-editorial-surfaceLow px-5 py-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="stage1-prompt-manager-title"
                className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk"
              >
                1단계 교육 콘텐츠 프롬프트 관리
              </h3>
              <span className="rounded-full bg-editorial-secondaryBg px-2.5 py-0.5 font-sans text-[11px] font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                {categoryName || '카테고리'}
              </span>
            </div>
            <p className="mt-1 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              이 카테고리 전용으로 여러 버전의 1단계 프롬프트를 저장하고 필요에 맞게 골라 실행할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isWorking}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-editorial-inkMuted transition-colors hover:bg-editorial-surfaceMid hover:text-editorial-ink disabled:opacity-50 dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh dark:hover:text-editorial-darkInk"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:grid md:grid-cols-[260px_1fr] md:overflow-hidden">
          {/* Left preset list */}
          <aside className="flex shrink-0 max-h-44 flex-col overflow-y-auto border-b border-editorial-border bg-editorial-surfaceLow/60 p-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow md:max-h-none md:border-b-0 md:border-r md:overflow-y-auto">
            <button
              type="button"
              onClick={() => selectEditorItem('new')}
              disabled={isWorking}
              className="mb-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-editorial-primary px-3.5 py-2 font-sans text-xs font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
            >
              <Plus className="h-3.5 w-3.5" />
              새 버전 추가
            </button>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => selectEditorItem('default')}
                className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  activeKey === 'default'
                    ? 'border-editorial-primary bg-editorial-surface ring-1 ring-editorial-primary/20 dark:border-editorial-darkPrimary dark:bg-editorial-darkSurfaceHigh'
                    : 'border-editorial-border/70 bg-editorial-surface/60 hover:bg-editorial-surface dark:border-editorial-darkBorder dark:bg-editorial-darkSurface/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-xs font-bold text-editorial-ink dark:text-editorial-darkInk">
                    기본 프롬프트 (내장)
                  </span>
                  {selectedPresetId === '' && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <Check className="h-2.5 w-2.5" /> 선택됨
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-sans text-[11px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  읽기 전용 · 복사해서 새 버전 생성 가능
                </p>
              </button>

              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectEditorItem(preset.id)}
                  className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    activeKey === preset.id
                      ? 'border-editorial-primary bg-editorial-surface ring-1 ring-editorial-primary/20 dark:border-editorial-darkPrimary dark:bg-editorial-darkSurfaceHigh'
                      : 'border-editorial-border/70 bg-editorial-surface/60 hover:bg-editorial-surface dark:border-editorial-darkBorder dark:bg-editorial-darkSurface/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-sans text-xs font-bold text-editorial-ink dark:text-editorial-darkInk">
                      {preset.name}
                    </span>
                    {selectedPresetId === preset.id && (
                      <span className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <Check className="h-2.5 w-2.5" /> 선택됨
                      </span>
                    )}
                  </div>
                  {preset.description && (
                    <p className="mt-0.5 line-clamp-2 font-sans text-[11px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                      {preset.description}
                    </p>
                  )}
                </button>
              ))}

              {presets.length === 0 && (
                <p className="px-2 py-4 text-center font-sans text-[11px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  저장된 버전이 없습니다.
                  <br />
                  새 버전을 추가해 보세요.
                </p>
              )}
            </div>
          </aside>

          {/* Right editor */}
          <div className="flex flex-1 flex-col p-4 sm:p-5 space-y-3 md:min-h-0 md:overflow-y-auto">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 font-sans text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {isViewingDefault ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow/80 px-3.5 py-2.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
                <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  내장 기본 프롬프트 미리보기 (읽기 전용)
                </span>
                <button
                  type="button"
                  onClick={() => handleDuplicate('기본 프롬프트', '', defaultPrompt)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-3 py-1 font-sans text-xs font-semibold text-editorial-ink hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
                >
                  <Copy className="h-3.5 w-3.5" />
                  기본값 복사해 새 버전 만들기
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-sans text-xs font-semibold text-editorial-inkMuted">
                    버전 이름 *
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="예: 실전 회화 · 정중체 강조"
                    className="w-full rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-2 font-sans text-sm text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-sans text-xs font-semibold text-editorial-inkMuted">
                    간단 설명 (선택)
                  </span>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="예: 알레르기·주문 변경 상황 특화"
                    className="w-full rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-2 font-sans text-sm text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
                  />
                </label>
              </div>
            )}

            <div className="rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow/70 p-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
              <p className="mb-2 font-sans text-[11px] font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                치환 변수 ({isViewingDefault ? '클릭하면 복사' : '클릭하면 커서 위치에 삽입'})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STAGE1_PROMPT_PLACEHOLDERS.map((item) => (
                  <button
                    key={item.token}
                    type="button"
                    onClick={() => void insertToken(item.token)}
                    className="inline-flex items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-2.5 py-1 text-[11px] transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
                  >
                    <code className="font-mono font-semibold text-editorial-ink dark:text-editorial-darkInk">
                      {copiedToken === item.token ? '완료!' : item.token}
                    </code>
                    <span className="font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                      {item.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {isMissingExistingContext && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-sans text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  <code className="font-mono font-semibold">{'{{EXISTING_CONTEXT}}'}</code> 변수가 빠져 있습니다. 실행 시 기존 번들 중복 방지 목록이 자동으로 맨 아래에 덧붙여집니다.
                </span>
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={prompt}
              readOnly={isViewingDefault}
              onChange={(e) => {
                setPrompt(e.target.value);
                setError(null);
              }}
              spellCheck={false}
              className={`min-h-[220px] sm:min-h-[300px] flex-1 w-full resize-y rounded-lg border p-3.5 font-mono text-xs leading-relaxed outline-none ${
                isViewingDefault
                  ? 'border-editorial-border/70 bg-editorial-surfaceLow text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLowest dark:text-editorial-darkInkMuted'
                  : 'border-editorial-border bg-editorial-surface text-editorial-ink focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLowest dark:text-editorial-darkInk'
              }`}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-editorial-border bg-editorial-surfaceLow px-4 py-3 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-2">
            {!isViewingDefault && !isCreatingNew && (
              <>
                <button
                  type="button"
                  onClick={() => handleDuplicate(name, description, prompt)}
                  disabled={isWorking}
                  className="inline-flex items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-3.5 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
                >
                  <Copy className="h-3.5 w-3.5" />
                  복제
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={isWorking}
                  className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-editorial-surface px-3.5 py-1.5 font-sans text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:bg-editorial-darkSurface dark:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  삭제
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isWorking}
              className="rounded-full border border-editorial-border bg-editorial-surface px-4 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
            >
              닫기
            </button>
            {isViewingDefault ? (
              <button
                type="button"
                onClick={() => {
                  onSelectPreset('');
                  onClose();
                }}
                className="rounded-full bg-editorial-primary px-5 py-1.5 font-sans text-xs font-semibold text-white hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
              >
                기본값 선택
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleSave(false)}
                  disabled={isWorking}
                  className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-4 py-1.5 font-sans text-xs font-semibold text-editorial-ink hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
                >
                  {isWorking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  저장
                </button>
                <button
                  type="button"
                  onClick={() => void handleSave(true)}
                  disabled={isWorking}
                  className="inline-flex items-center gap-1.5 rounded-full bg-editorial-primary px-5 py-1.5 font-sans text-xs font-semibold text-white hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
                >
                  {isWorking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  저장 후 선택
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

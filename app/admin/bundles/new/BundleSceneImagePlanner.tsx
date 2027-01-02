'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  CheckCircle2,
  Copy,
  FileJson,
  ImagePlus,
  LayoutGrid,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  buildSceneGroupImagePrompt,
  createBalancedSceneGroups,
  parseSceneGroupsJson,
  type BundleImagePromptInput,
  type BundleImageSceneGroup,
} from '@/lib/admin/bundle-image-prompts';

interface UploadedImageItem {
  file?: File;
  previewUrl: string;
  remoteUrl?: string;
}

interface BundleSceneImagePlannerProps {
  sentences: Array<{ sentence: string; translation: string; translation_en: string }>;
  sceneGroups: BundleImageSceneGroup[];
  uploadedImages: UploadedImageItem[];
  promptInput: BundleImagePromptInput;
  onSceneGroupsChange: (next: BundleImageSceneGroup[]) => void;
  onAssignSceneImage: (groupId: string, file: File) => void;
  onToggleSentenceInGroup: (groupId: string, sentenceIndex: number) => void;
  onCopyPlanPrompt: () => void;
  isPlanPromptCopied: boolean;
}

export default function BundleSceneImagePlanner({
  sentences,
  sceneGroups,
  uploadedImages,
  promptInput,
  onSceneGroupsChange,
  onAssignSceneImage,
  onToggleSentenceInGroup,
  onCopyPlanPrompt,
  isPlanPromptCopied,
}: BundleSceneImagePlannerProps) {
  const [isJsonPanelOpen, setIsJsonPanelOpen] = useState(false);
  const [sceneJsonInput, setSceneJsonInput] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [unassignedNumbers, setUnassignedNumbers] = useState<number[]>([]);
  const [copiedSceneId, setCopiedSceneId] = useState<string | null>(null);

  const handleApplySceneJson = () => {
    try {
      const parsed = parseSceneGroupsJson(sceneJsonInput, sentences.length);
      onSceneGroupsChange(parsed.groups);
      setUnassignedNumbers(parsed.unassignedNumbers);
      setJsonError(null);
      setIsJsonPanelOpen(false);
      setSceneJsonInput('');
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : '장면 묶음 JSON 적용에 실패했습니다.');
    }
  };

  const handleAutoGroup = () => {
    const groups = createBalancedSceneGroups(sentences, 3);
    onSceneGroupsChange(groups);
    setUnassignedNumbers([]);
    setJsonError(null);
  };

  const handleAddEmptyGroup = () => {
    onSceneGroupsChange([
      ...sceneGroups,
      {
        id: `scene-manual-${Date.now()}-${sceneGroups.length}`,
        title: `장면 ${sceneGroups.length + 1}`,
        sentenceIndexes: [],
        imageIndex: null,
      },
    ]);
  };

  const handleUpdateTitle = (groupId: string, title: string) => {
    onSceneGroupsChange(
      sceneGroups.map((group) => (group.id === groupId ? { ...group, title } : group)),
    );
  };

  const handleRemoveGroup = (groupId: string) => {
    onSceneGroupsChange(sceneGroups.filter((group) => group.id !== groupId));
  };

  const handleCopyGroupPrompt = async (group: BundleImageSceneGroup) => {
    const prompt = buildSceneGroupImagePrompt(group, promptInput);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedSceneId(group.id);
      setTimeout(() => {
        setCopiedSceneId((current) => (current === group.id ? null : current));
      }, 2000);
    } catch {
      alert('장면 이미지 프롬프트 복사에 실패했습니다.');
    }
  };

  const handleGroupPaste = (e: React.ClipboardEvent<HTMLElement>, groupId: string) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItem = items.find((item) => item.kind === 'file' && item.type.startsWith('image/'));
    if (!imageItem) return;

    const blob = imageItem.getAsFile();
    if (!blob) return;

    e.preventDefault();
    e.stopPropagation();
    const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
    const file = new File([blob], `scene-${groupId}-${Date.now()}.${ext}`, {
      type: blob.type || 'image/png',
    });
    onAssignSceneImage(groupId, file);
  };

  const sentenceOwnerByIndex = new Map<number, string>();
  for (const group of sceneGroups) {
    for (const idx of group.sentenceIndexes) {
      sentenceOwnerByIndex.set(idx, group.id);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-editorial-border bg-editorial-surfaceLow/60 p-4 sm:p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-editorial-ink dark:text-editorial-darkInk">
            문장 묶음별 이미지 계획
          </h3>
          <p className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted mt-0.5">
            전체 문장({sentences.length}개)을 장면별로 묶고, 각 묶음에 이미지를 붙여넣으면 해당 문장들에 자동 연결됩니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyPlanPrompt}
            className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-3 py-1.5 text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
          >
            {isPlanPromptCopied ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-editorial-success dark:text-emerald-400" />
                <span>묶음 프롬프트 복사됨</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>장면 묶음 프롬프트 복사</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsJsonPanelOpen((prev) => !prev);
              setJsonError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-3 py-1.5 text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>JSON 붙여넣기</span>
          </button>

          <button
            type="button"
            onClick={handleAutoGroup}
            className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-3 py-1.5 text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>자동 묶음</span>
          </button>

          <button
            type="button"
            onClick={handleAddEmptyGroup}
            className="inline-flex items-center gap-1.5 rounded-full border border-editorial-primary/30 bg-editorial-secondaryBg/60 px-3 py-1.5 text-xs font-semibold text-editorial-secondaryInk transition-colors hover:bg-editorial-secondaryBg dark:border-editorial-darkPrimary/30 dark:bg-editorial-darkSecondaryBg/60 dark:text-editorial-darkSecondaryInk"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>묶음 추가</span>
          </button>
        </div>
      </div>

      {isJsonPanelOpen && (
        <div className="space-y-2.5 rounded-xl border border-editorial-border bg-editorial-surface p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
          <p className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            AI가 생성한 <code className="font-mono text-[11px]">{`{ "scenes": [...] }`}</code> JSON을 붙여넣으세요.
          </p>
          <textarea
            rows={5}
            value={sceneJsonInput}
            onChange={(e) => setSceneJsonInput(e.target.value)}
            placeholder='{"scenes":[{"title":"카페 입장","sentence_numbers":[1,2],"image_prompt":"..."}]}'
            className="w-full rounded-lg border border-editorial-darkBorder bg-editorial-darkSurfaceLowest p-3 font-mono text-xs text-editorial-darkInk outline-none focus:ring-2 focus:ring-editorial-secondaryBg/60"
          />
          {jsonError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{jsonError}</p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsJsonPanelOpen(false);
                setJsonError(null);
              }}
              className="rounded-full border border-editorial-border px-3 py-1.5 text-xs font-semibold text-editorial-inkMuted hover:bg-editorial-surfaceLow dark:border-editorial-darkBorder dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleApplySceneJson}
              className="rounded-full bg-editorial-primary px-4 py-1.5 text-xs font-semibold text-white hover:bg-editorial-primaryHover transition-colors"
            >
              묶음 적용
            </button>
          </div>
        </div>
      )}

      {unassignedNumbers.length > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
          아직 묶음에 포함되지 않은 문장 번호: {unassignedNumbers.map((n) => `#${n}`).join(', ')}
        </p>
      )}

      {sceneGroups.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sceneGroups.map((group) => {
            const attachedImage =
              group.imageIndex !== null ? uploadedImages[group.imageIndex] : undefined;

            return (
              <div
                key={group.id}
                className="flex flex-col gap-3 rounded-xl border border-editorial-border bg-editorial-surface p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={group.title}
                    onChange={(e) => handleUpdateTitle(group.id, e.target.value)}
                    placeholder="장면 제목"
                    className="w-full sm:w-auto sm:flex-1 min-w-0 rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-1.5 text-sm font-semibold text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyGroupPrompt(group)}
                    title="이 장면 이미지 생성 프롬프트 복사"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-editorial-border bg-editorial-surfaceLow px-2.5 py-1.5 text-[11px] font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                  >
                    {copiedSceneId === group.id ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-editorial-success dark:text-emerald-400" />
                        <span>복사됨</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>프롬프트 복사</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveGroup(group.id)}
                    aria-label="장면 묶음 삭제"
                    className="shrink-0 rounded-lg p-1.5 text-editorial-inkMuted hover:bg-red-50 hover:text-red-600 dark:text-editorial-darkInkMuted dark:hover:bg-red-900/20 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Sentence Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {sentences.map((item, idx) => {
                    const owner = sentenceOwnerByIndex.get(idx);
                    const isInThisGroup = owner === group.id;
                    const isInOtherGroup = Boolean(owner && owner !== group.id);
                    return (
                      <button
                        key={idx}
                        type="button"
                        title={`#${idx + 1}: ${item.sentence}`}
                        onClick={() => onToggleSentenceInGroup(group.id, idx)}
                        className={`rounded-md px-2.5 py-1.5 sm:px-2 sm:py-0.5 font-mono text-xs sm:text-[11px] font-semibold transition-colors ${
                          isInThisGroup
                            ? 'bg-editorial-primary text-white'
                            : isInOtherGroup
                              ? 'bg-editorial-surfaceMid text-editorial-inkMuted/60 hover:bg-editorial-secondaryBg/70 hover:text-editorial-secondaryInk dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted/60'
                              : 'border border-editorial-border bg-editorial-surfaceLow text-editorial-inkMuted hover:border-editorial-primary/60 hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted'
                        }`}
                      >
                        #{idx + 1}
                      </button>
                    );
                  })}
                </div>

                {group.imagePrompt && (
                  <p className="line-clamp-2 rounded-lg bg-editorial-surfaceLow px-2.5 py-1.5 text-[11px] leading-relaxed text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh/60 dark:text-editorial-darkInkMuted">
                    {group.imagePrompt}
                  </p>
                )}

                {/* Image Paste/Upload Slot */}
                <div
                  tabIndex={0}
                  onPaste={(e) => handleGroupPaste(e, group.id)}
                  className="group relative aspect-[16/9] overflow-hidden rounded-lg border-2 border-dashed border-editorial-border bg-editorial-surfaceLow transition-colors hover:border-editorial-primary/70 focus:outline-none focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh/40 dark:hover:border-editorial-darkPrimary"
                >
                  {attachedImage ? (
                    <>
                      <Image
                        src={attachedImage.previewUrl}
                        alt={group.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 400px"
                        className="object-cover"
                        unoptimized
                      />
                      <div className="absolute bottom-2 left-2 rounded-full bg-editorial-ink/75 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                        #{(group.imageIndex ?? 0) + 1} 연결됨 ({group.sentenceIndexes.length}문장)
                      </div>
                      <label className="absolute top-2 right-2 inline-flex cursor-pointer items-center gap-1 rounded-full bg-editorial-surface/95 px-2.5 py-1 text-[11px] font-semibold text-editorial-primary shadow-sm opacity-90 transition hover:opacity-100 dark:bg-editorial-darkSurface/95 dark:text-editorial-darkPrimary">
                        <ImagePlus className="h-3.5 w-3.5" />
                        교체
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) onAssignSceneImage(group.id, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </>
                  ) : (
                    <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-1 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                      <ImagePlus className="h-5 w-5 text-editorial-primary dark:text-editorial-darkPrimary" />
                      <span className="text-xs font-semibold">
                        탭하여 이미지 업로드<span className="hidden sm:inline"> 또는 Ctrl+V 붙여넣기</span>
                      </span>
                      <span className="text-[10px] opacity-75">
                        등록 시 선택된 {group.sentenceIndexes.length}개 문장에 자동 연결
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onAssignSceneImage(group.id, file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

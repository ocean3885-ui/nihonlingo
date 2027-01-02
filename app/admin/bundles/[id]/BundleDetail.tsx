'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowDown, ArrowLeft, ArrowUp, Book, Check, CheckCircle2, CheckSquare, Copy, Edit2, ExternalLink, EyeOff, Filter, Globe, GripVertical, ImageIcon, Layout, Loader2, MessageCircle, RotateCcw, Save, Search, ShieldCheck, Sparkles, Square, Tag, Trash2, UploadCloud, Volume2, X } from 'lucide-react';
import { evaluateBundlePublishChecklist } from '@/lib/admin/bundle-postprocess';
import { bundleLevelOptions, getBundleLevelDisplay } from '@/lib/bundle-level';
import { formatDate, getPublicUrl } from '@/lib/utils';
import { updateBundle, deleteBundle, listCategories, listBundleTypes, updateBundleItemImage, deleteBundleItemsBulk, updateBundleItemsOrder, regenerateBundleItemSentenceTTS } from '@/lib/supabase/services/bundles';
import { deleteFileFromPublicUrl, uploadThumbnail } from '@/lib/supabase/services/storage';
import { compressImageForUpload } from '@/lib/image-compression';
import { defaultAdminTtsOptions } from '@/lib/admin-tts-options';
import TTSSettingsFields from '@/components/admin/TTSSettingsFields';
import { MAX_VERIFY_BATCH_SIZE, resolveAutoVerifyRequestCount } from '@/lib/words/auto-verify';
import AutoVerifyWizard from '../../words/AutoVerifyWizard';
import { useAutoVerification } from '../../words/hooks/useAutoVerification';
import type { AutoVerifyBatchSize, AutoVerifyModelProvider } from '../../words/hooks/useAutoVerification';
import type { Word } from '../../words/words.types';
import BundleImageMapper from './BundleImageMapper';

const AUTO_VERIFY_MODEL_OPTIONS: {
  id: AutoVerifyModelProvider;
  name: string;
  description: string;
}[] = [
  { id: 'chatgpt', name: 'ChatGPT', description: 'OpenAI API 모델로 정밀 검수' },
  { id: 'gemini', name: 'Gemini', description: 'Google 모델로 빠른 검수' },
  { id: 'deepseek', name: 'DeepSeek', description: '기본 생성 모델로 검수' },
];

const BASIC_EXCLUDED_LEMMAS = new Set([
  'yo', 'tú', 'tu', 'él', 'el', 'ella', 'ello', 'ellos', 'ellas', 'usted', 'ustedes',
  'nosotros', 'nosotras', 'vosotros', 'vosotras',
  'me', 'te', 'se', 'nos', 'os', 'le', 'les', 'lo', 'la', 'los', 'las',
  'mi', 'mis', 'tu', 'tus', 'su', 'sus', 'nuestro', 'nuestra', 'nuestros', 'nuestras',
  'de', 'a', 'en', 'con', 'por', 'para', 'sin', 'sobre', 'un', 'una', 'unos', 'unas',
  'y', 'e', 'o', 'u', 'que', 'pero', 'si', 'sí', 'no', 'muy', 'más',
  'este', 'esta', 'estos', 'estas', 'esto', 'ese', 'esa', 'esos', 'esas', 'eso',
]);

export default function BundleDetail({ 
  bundle: initialBundle, 
  items, 
  words = [],
  initialStudyWordIds = [],
  otherBundleStudyCounts = {},
  blogPosts = []
}: { 
  bundle: any; 
  items: any[]; 
  words?: any[];
  initialStudyWordIds?: number[];
  otherBundleStudyCounts?: Record<number, number>;
  blogPosts?: { slug: string; title: string; status: string }[];
}) {
  const router = useRouter();
  const [bundle, setBundle] = useState(initialBundle);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingBundleImage, setIsUploadingBundleImage] = useState(false);
  const pendingThumbnailUploadsRef = useRef<string[]>([]);
  const pendingBundleImageUploadsRef = useRef<string[]>([]);
  
  // Selection Mode State
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [currentItems, setCurrentItems] = useState(items);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isSortMode, setIsSortMode] = useState(false);
  const [sortableItems, setSortableItems] = useState(items);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [ttsModalItem, setTtsModalItem] = useState<any | null>(null);
  const [isRegeneratingItemAudio, setIsRegeneratingItemAudio] = useState(false);
  const [itemTtsOptions, setItemTtsOptions] = useState(defaultAdminTtsOptions);
  const [isSentenceListCopied, setIsSentenceListCopied] = useState(false);
  const [isBlogPromptCopied, setIsBlogPromptCopied] = useState(false);
  
  // Edit Form State
  const [editForm, setEditForm] = useState({
    title: initialBundle.title,
    title_en: initialBundle.title_en || '',
    description: initialBundle.description || '',
    description_en: initialBundle.description_en || '',
    level: initialBundle.level,
    is_published: initialBundle.is_published,
    access_level: (initialBundle.access_level || 'free') as 'free' | 'premium',
    category_id: initialBundle.category_id,
    type_id: initialBundle.type_id,
    image_url: initialBundle.image_url || '',
    thumbnail_url: initialBundle.thumbnail_url || '',
    blog_post_slug: initialBundle.blog_post_slug || ''
  });

  const [itemMappings, setItemMappings] = useState<{ [key: string]: string | null }>(
    items.reduce((acc, item) => ({ ...acc, [item.id]: item.image_url || null }), {})
  );
  const [bundleWords, setBundleWords] = useState<Word[]>(words as Word[]);
  const autoVerification = useAutoVerification({
    words: bundleWords,
    setWords: setBundleWords,
    sessionScope: `bundle:${bundle.id}`,
  });
  const unverifiedWords = bundleWords.filter((w) => !w.is_verified);
  const bundleAutoVerifyRequestSize = resolveAutoVerifyRequestCount(
    autoVerification.batchSize,
    unverifiedWords.length
  );
  const [isAutoVerifyModalOpen, setIsAutoVerifyModalOpen] = useState(false);
  const [autoVerifyModelProvider, setAutoVerifyModelProvider] = useState<AutoVerifyModelProvider>('chatgpt');
  const [isTogglingPublish, setIsTogglingPublish] = useState(false);

  const sortedWords = [...bundleWords].sort((a, b) =>
    String(a.word || '').localeCompare(String(b.word || ''), 'es', { sensitivity: 'base' })
  );

  // Study Words State
  const [studyWordIds, setStudyWordIds] = useState<number[]>(initialStudyWordIds || []);
  const [isEditingStudyWords, setIsEditingStudyWords] = useState(false);
  const [selectedWordIds, setSelectedWordIds] = useState<Set<number>>(() => new Set(initialStudyWordIds || []));
  const [isSavingStudyWords, setIsSavingStudyWords] = useState(false);
  const [isRecommendingStudyWords, setIsRecommendingStudyWords] = useState(false);
  const [recommendModelProvider, setRecommendModelProvider] = useState<AutoVerifyModelProvider>('chatgpt');
  const [recommendedReasons, setRecommendedReasons] = useState<Record<number, string>>({});
  const [wordFilter, setWordFilter] = useState<'all' | 'selected' | 'unselected' | 'unverified'>('all');
  const [wordSearch, setWordSearch] = useState('');

  const publishChecklist = evaluateBundlePublishChecklist({
    hasImage: Boolean(bundle.image_url || bundle.thumbnail_url),
    unverifiedWordCount: unverifiedWords.length,
    studyWordCount: studyWordIds.length,
    totalWordCount: bundleWords.length,
  });

  const scrollToWordsSection = (nextFilter?: 'all' | 'selected' | 'unselected' | 'unverified') => {
    if (nextFilter) {
      setWordFilter(nextFilter);
    }
    const element = document.getElementById('bundle-words-section');
    element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleTogglePublish = async () => {
    const nextPublished = !bundle.is_published;
    if (nextPublished && !publishChecklist.allReady) {
      const ok = confirm(
        `아직 완료되지 않은 항목이 있습니다:\n- ${publishChecklist.pendingLabels.join('\n- ')}\n\n그래도 공개 발행할까요?`
      );
      if (!ok) return;
    } else if (!nextPublished) {
      const ok = confirm('이 번들을 비공개로 전환할까요?');
      if (!ok) return;
    }

    setIsTogglingPublish(true);
    try {
      const updated = await updateBundle(bundle.id, { is_published: nextPublished });
      setBundle((prev: any) => ({ ...prev, ...updated, is_published: nextPublished }));
      setEditForm((prev) => ({ ...prev, is_published: nextPublished }));
      router.refresh();
    } catch (err: any) {
      alert(err?.message || '공개 상태 변경에 실패했습니다.');
    } finally {
      setIsTogglingPublish(false);
    }
  };

  const handleStartEditWords = () => {
    setSelectedWordIds(new Set(studyWordIds));
    setIsEditingStudyWords(true);
    setWordFilter('all');
    setWordSearch('');
  };

  const handleCancelEditWords = () => {
    setSelectedWordIds(new Set(studyWordIds));
    setIsEditingStudyWords(false);
    setRecommendedReasons({});
    setWordFilter('all');
    setWordSearch('');
  };

  const handleToggleWord = (wordId: number) => {
    setSelectedWordIds((prev) => {
      const next = new Set(prev);
      if (next.has(wordId)) {
        next.delete(wordId);
      } else {
        next.add(wordId);
      }
      return next;
    });
  };

  const handleSelectAllWords = () => {
    setSelectedWordIds(new Set(bundleWords.map((w) => w.id)));
  };

  const handleDeselectAllWords = () => {
    setSelectedWordIds(new Set());
  };

  const handleExcludeBasicWords = () => {
    setSelectedWordIds((prev) => {
      const next = new Set(prev);
      for (const w of bundleWords) {
        const normalized = String(w.word || '').trim().toLowerCase();
        if (BASIC_EXCLUDED_LEMMAS.has(normalized)) {
          next.delete(w.id);
        }
      }
      return next;
    });
  };

  const handleRecommendStudyWords = async () => {
    if (bundleWords.length === 0) return;
    setIsEditingStudyWords(true);
    setWordFilter('all');
    setWordSearch('');
    setIsRecommendingStudyWords(true);
    try {
      const response = await fetch(`/api/admin/bundles/${bundle.id}/recommend-study-words`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelProvider: recommendModelProvider }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'AI 핵심 단어 추천에 실패했습니다.');
      }

      const recommendedIds = Array.isArray(data.recommendedWordIds)
        ? data.recommendedWordIds.map((id: unknown) => Number(id)).filter((id: number) => Number.isInteger(id) && id > 0)
        : [];
      const trimmedCount = Number(data.trimmedCount) || 0;
      setSelectedWordIds(new Set(recommendedIds));
      setRecommendedReasons(data.reasons && typeof data.reasons === 'object' ? data.reasons : {});
      alert(
        trimmedCount > 0
          ? `AI가 ${recommendedIds.length}개 단어를 추천했습니다 (타 번들 사용 많은 ${trimmedCount}개 자동 제외). 확인 후 저장해 주세요.`
          : `AI가 ${recommendedIds.length}개 단어를 추천했습니다. 확인 후 저장해 주세요.`
      );
    } catch (err: any) {
      console.error('Error recommending study words:', err);
      alert(err?.message || 'AI 핵심 단어 추천 중 오류가 발생했습니다.');
    } finally {
      setIsRecommendingStudyWords(false);
    }
  };

  const handleSaveStudyWords = async () => {
    setIsSavingStudyWords(true);
    try {
      const response = await fetch(`/api/admin/bundles/${bundle.id}/words`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wordIds: Array.from(selectedWordIds) }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to save study words');
      }

      const data = await response.json();
      setStudyWordIds(data.selectedWordIds || Array.from(selectedWordIds));
      setIsEditingStudyWords(false);
      setRecommendedReasons({});
      router.refresh();
      alert('학습 대상 단어가 성공적으로 저장되었습니다.');
    } catch (err: any) {
      console.error('Error saving study words:', err);
      alert(`저장에 실패했습니다: ${err.message}`);
    } finally {
      setIsSavingStudyWords(false);
    }
  };

  const displayedWords = sortedWords.filter((w) => {
    if (wordSearch.trim()) {
      const q = wordSearch.trim().toLowerCase();
      const matchWord = String(w.word || '').toLowerCase().includes(q);
      const matchMeaningKo = getMeaningDisplay(w.meaning_ko).toLowerCase().includes(q);
      const matchMeaningEn = getMeaningDisplay(w.meaning_en).toLowerCase().includes(q);
      if (!matchWord && !matchMeaningKo && !matchMeaningEn) return false;
    }
    const activeWordIds = isEditingStudyWords ? selectedWordIds : new Set(studyWordIds);
    const isSelected = activeWordIds.has(w.id);
    if (wordFilter === 'selected' && !isSelected) return false;
    if (wordFilter === 'unselected' && isSelected) return false;
    if (wordFilter === 'unverified' && w.is_verified === true) return false;
    return true;
  });

  const orderedSourceSentences = currentItems
    .map(item => item.sentences?.sentence?.trim())
    .filter((sentence): sentence is string => Boolean(sentence));

  const updateItemAudioInState = (itemId: string, audioUrl: string) => {
    const updateItem = (item: any) => item.id === itemId
      ? {
          ...item,
          audio_url: audioUrl,
          sentences: item.sentences
            ? { ...item.sentences, audio_url: audioUrl }
            : item.sentences
        }
      : item;

    setCurrentItems(prev => prev.map(updateItem));
    setSortableItems(prev => prev.map(updateItem));
  };

  const handleRegenerateItemAudio = async () => {
    if (!ttsModalItem) return;

    setIsRegeneratingItemAudio(true);
    try {
      const newAudioUrl = await regenerateBundleItemSentenceTTS(ttsModalItem.id, itemTtsOptions);
      updateItemAudioInState(ttsModalItem.id, newAudioUrl);
      setTtsModalItem(null);
      router.refresh();
    } catch (err: any) {
      alert(err.message || '번들 아이템 음성 재생성 중 오류가 발생했습니다.');
    } finally {
      setIsRegeneratingItemAudio(false);
    }
  };

  const playAudio = (audioUrl: string | null | undefined) => {
    const src = getPublicUrl(audioUrl || null);
    if (!src) return;

    new Audio(src).play().catch(err => {
      console.error('Failed to play audio:', err);
      alert('오디오를 재생할 수 없습니다. 파일 경로나 스토리지 공개 URL을 확인해주세요.');
    });
  };
  
  const [categories, setCategories] = useState<any[]>([]);
  const [bundleTypes, setBundleTypes] = useState<any[]>([]);

  useEffect(() => {
    const fetchOptions = async () => {
      const [categoryData, typeData] = await Promise.all([
        listCategories(),
        listBundleTypes()
      ]);
      setCategories(categoryData);
      setBundleTypes(typeData);
    };
    fetchOptions();
  }, []);

  const buildMappingsFromItems = (sourceItems: any[]) =>
    sourceItems.reduce((acc, item) => ({ ...acc, [item.id]: item.image_url || null }), {});

  const deleteThumbnailUrls = async (urls: string[]) => {
    const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
    await Promise.allSettled(uniqueUrls.map(url => deleteFileFromPublicUrl(url)));
  };

  const handleCancelEdit = async () => {
    const pendingUploads = pendingThumbnailUploadsRef.current;
    const pendingBundleImageUploads = pendingBundleImageUploadsRef.current;
    pendingThumbnailUploadsRef.current = [];
    pendingBundleImageUploadsRef.current = [];
    await deleteThumbnailUrls(pendingUploads);
    await deleteThumbnailUrls(pendingBundleImageUploads);

    setEditForm({
      title: bundle.title,
      title_en: bundle.title_en || '',
      description: bundle.description || '',
      description_en: bundle.description_en || '',
      level: bundle.level,
      is_published: bundle.is_published,
      access_level: (bundle.access_level || 'free') as 'free' | 'premium',
      category_id: bundle.category_id,
      type_id: bundle.type_id,
      image_url: bundle.image_url || '',
      thumbnail_url: bundle.thumbnail_url || '',
      blog_post_slug: bundle.blog_post_slug || ''
    });
    setItemMappings(buildMappingsFromItems(currentItems));
    setIsEditing(false);
  };

  const moveSortableItem = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= sortableItems.length || fromIndex === toIndex) return;

    setSortableItems(prev => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const enterSortMode = () => {
    setSortableItems(currentItems);
    setSelectedItems([]);
    setIsSelectMode(false);
    setIsSortMode(true);
  };

  const cancelSortMode = () => {
    setSortableItems(currentItems);
    setDraggedItemId(null);
    setIsSortMode(false);
  };

  const handleSortDrop = (targetIndex: number) => {
    if (!draggedItemId) return;

    const fromIndex = sortableItems.findIndex(item => item.id === draggedItemId);
    moveSortableItem(fromIndex, targetIndex);
    setDraggedItemId(null);
  };

  const handleSaveOrder = async () => {
    setIsSavingOrder(true);

    try {
      await updateBundleItemsOrder(bundle.id, sortableItems.map(item => item.id));
      const orderedItems = sortableItems.map((item, index) => ({ ...item, order_index: index }));
      setCurrentItems(orderedItems);
      setSortableItems(orderedItems);
      setIsSortMode(false);
      router.refresh();
    } catch (e) {
      alert('순서 저장 중 오류가 발생했습니다.');
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);

    try {
      const compressedFile = await compressImageForUpload(file, { maxWidth: 768 });
      const formData = new FormData();
      formData.append('file', compressedFile);

      const url = await uploadThumbnail(formData, `bundles/${bundle.id}/thumbnail`);
      const previousPendingUpload = pendingThumbnailUploadsRef.current.find(uploadedUrl => uploadedUrl === editForm.thumbnail_url);

      if (previousPendingUpload) {
        pendingThumbnailUploadsRef.current = pendingThumbnailUploadsRef.current.filter(uploadedUrl => uploadedUrl !== previousPendingUpload);
        await deleteThumbnailUrls([previousPendingUpload]);
      }

      pendingThumbnailUploadsRef.current = [...pendingThumbnailUploadsRef.current, url];
      setEditForm(prev => ({ ...prev, thumbnail_url: url }));
      e.target.value = '';
    } catch (err: any) {
      alert(err.message || '이미지 업로드에 실패했습니다.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleBundleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingBundleImage(true);

    try {
      const compressedFile = await compressImageForUpload(file, { maxWidth: 1024 });
      const formData = new FormData();
      formData.append('file', compressedFile);

      const url = await uploadThumbnail(formData, `bundles/${bundle.id}/image`);
      const previousPendingUpload = pendingBundleImageUploadsRef.current.find(uploadedUrl => uploadedUrl === editForm.image_url);

      if (previousPendingUpload) {
        pendingBundleImageUploadsRef.current = pendingBundleImageUploadsRef.current.filter(uploadedUrl => uploadedUrl !== previousPendingUpload);
        await deleteThumbnailUrls([previousPendingUpload]);
      }

      pendingBundleImageUploadsRef.current = [...pendingBundleImageUploadsRef.current, url];
      setEditForm(prev => ({ ...prev, image_url: url }));
      e.target.value = '';
    } catch (err: any) {
      alert(err.message || '이미지 업로드에 실패했습니다.');
    } finally {
      setIsUploadingBundleImage(false);
    }
  };

  const handleUpdate = async () => {
    setIsLoading(true);
    try {
      const previousBundleImageUrl = bundle.image_url || '';
      const nextBundleImageUrl = editForm.image_url || '';
      const previousThumbnailUrl = bundle.thumbnail_url || '';
      const nextThumbnailUrl = editForm.thumbnail_url || '';
      const pendingUploads = pendingThumbnailUploadsRef.current;
      const pendingBundleImageUploads = pendingBundleImageUploadsRef.current;

      // 1. 번들 기본 정보 업데이트
      const updated = await updateBundle(bundle.id, {
        ...editForm,
        title_en: editForm.title_en || null,
        description_en: editForm.description_en || null,
        blog_post_slug: editForm.blog_post_slug?.trim() || null
      });
      
      // 2. 각 아이템 이미지 업데이트 (변경된 것만)
      const itemUpdatePromises = Object.entries(itemMappings).map(([itemId, imageUrl]) => {
        const originalItem = currentItems.find(it => it.id === itemId);
        if (originalItem && originalItem.image_url !== imageUrl) {
          return updateBundleItemImage(itemId, imageUrl);
        }
        return Promise.resolve(null);
      });
      
      await Promise.all(itemUpdatePromises);

      const updatedItems = currentItems.map(item => ({
        ...item,
        image_url: itemMappings[item.id] || null
      }));
      
      const selectedCat = categories.find(c => c.id === editForm.category_id);
      const selectedType = bundleTypes.find(t => t.id === editForm.type_id);
      setBundle({ 
        ...bundle, 
        ...updated, 
        bundle_category: selectedCat ? { 
          id: selectedCat.id, 
          name: selectedCat.name,
          name_en: selectedCat.name_en 
        } : null,
        bundle_type: selectedType ? {
          id: selectedType.id,
          name: selectedType.name,
          code: selectedType.code
        } : null
      });
      setCurrentItems(updatedItems);
      setItemMappings(buildMappingsFromItems(updatedItems));

      const stalePendingUploads = pendingUploads.filter(url => url !== nextThumbnailUrl);
      const stalePendingBundleImageUploads = pendingBundleImageUploads.filter(url => url !== nextBundleImageUrl);
      const shouldDeletePreviousBundleImage =
        previousBundleImageUrl &&
        previousBundleImageUrl !== nextBundleImageUrl &&
        !pendingBundleImageUploads.includes(previousBundleImageUrl);
      const shouldDeletePreviousThumbnail =
        previousThumbnailUrl &&
        previousThumbnailUrl !== nextThumbnailUrl &&
        !pendingUploads.includes(previousThumbnailUrl);

      pendingThumbnailUploadsRef.current = [];
      pendingBundleImageUploadsRef.current = [];
      await deleteThumbnailUrls([
        ...stalePendingBundleImageUploads,
        ...(shouldDeletePreviousBundleImage ? [previousBundleImageUrl] : []),
        ...stalePendingUploads,
        ...(shouldDeletePreviousThumbnail ? [previousThumbnailUrl] : [])
      ]);
      
      router.refresh();
      setIsEditing(false);
    } catch (e) {
      alert('수정 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('정말 이 번들을 삭제하시겠습니까? 관련 아이템도 모두 삭제됩니다.')) return;
    setIsDeleting(true);
    try {
      await deleteBundle(bundle.id);
      router.push('/admin/bundles');
      router.refresh();
    } catch (e) {
      alert('삭제 중 오류가 발생했습니다.');
      setIsDeleting(false);
    }
  };

  function getMeaningDisplay(meaning: any): string {
    if (!meaning) return '-';
    if (typeof meaning === 'string') {
      try {
        const parsed = JSON.parse(meaning);
        return getMeaningDisplay(parsed);
      } catch (e) {
        return meaning;
      }
    }
    if (typeof meaning === 'object') {
      const val = meaning.ko || meaning.en || Object.values(meaning)[0];
      if (Array.isArray(val)) return val[0] || '-';
      if (typeof val === 'string') return val;
    }
    return '-';
  }

  function getSentenceWords(item: any) {
    const mappings = item.sentences?.word_sentence_map || [];
    const uniqueWords = new Map<number, any>();

    for (const mapping of mappings) {
      const word = Array.isArray(mapping.words) ? mapping.words[0] : mapping.words;
      if (word?.id && !uniqueWords.has(word.id)) {
        uniqueWords.set(word.id, {
          ...word,
          used_as: mapping.used_as || null,
        });
      }
    }

    return Array.from(uniqueWords.values());
  }

  const handleCopySourceSentences = async () => {
    if (orderedSourceSentences.length === 0) {
      alert('복사할 원문 문장이 없습니다.');
      return;
    }

    try {
      await navigator.clipboard.writeText(orderedSourceSentences.join('\n'));
      setIsSentenceListCopied(true);
      window.setTimeout(() => setIsSentenceListCopied(false), 1800);
    } catch (error) {
      alert('클립보드 복사에 실패했습니다.');
    }
  };

  const handleCopyBlogExplanationPrompt = async () => {
    const sentenceLines = currentItems
      .map((item, idx) => {
        const es = item.sentences?.sentence?.trim();
        const ko = item.sentences?.translation?.trim();
        if (!es) return null;
        return `${idx + 1}. ${es}${ko ? ` (${ko})` : ''}`;
      })
      .filter(Boolean)
      .join('\n');

    if (!sentenceLines) {
      alert('번들에 포함된 문장이 없습니다.');
      return;
    }

    const levelInfo = getBundleLevelDisplay(bundle.level, 'ko');
    const bundleImageUrl = bundle.image_url || bundle.thumbnail_url || '';
    const fixedBlogTitle = `${bundle.title} — 문장·문법 해설`;

    const promptText = `NihonLingo 일본어 학습 번들 「${bundle.title}」의 문장·문법 상세 해설 블로그 신규 글 JSON을 생성해줘.

역할:

* 너는 한국어 사용자를 대상으로 일본어 학습 콘텐츠를 쓰는 에디터야.
* 초보 학습자가 모바일에서도 빠르게 읽고 각 문장의 어순·문법 핵심만 직관적으로 이해할 수 있도록 군더더기 없이 콤팩트하게 작성해야 해.
* 일본어 예문, 한자 읽기(히라가나), 문법 설명은 정확하고 자연스러워야 해.

대상 번들 정보:

* 번들 ID (bundleId): ${bundle.id}
* 번들 제목: ${bundle.title}${bundle.title_en ? ` (${bundle.title_en})` : ''}
* 번들 설명: ${bundle.description || '일본어 회화 표현 묶음'}
* 카테고리: ${bundle.bundle_category?.name || '일반 회화'}
* 난이도: ${levelInfo.label} (${levelInfo.shortLabel})
* 번들 대표 이미지 URL: ${bundleImageUrl}

번들에 포함된 문장 목록 (순서대로):

${sentenceLines}

필드 규칙:

* bundleId는 반드시 "${bundle.id}"로 고정 (블로그 글 생성 시 해당 번들과 자동 연결됨)
* title은 번들 제목과 일치하도록 반드시 "${fixedBlogTitle}"로 고정
* category는 반드시 아래 스키마와 동일하게 { "slug": "bundle-guide", "name": "번들문장해설", "description": "NihonLingo 학습 번들의 문장 구조와 핵심 문법을 콤팩트하게 풀이한 해설" }로 고정
* slug는 영문 소문자 kebab-case로 작성하고, 영문 소문자, 숫자, 하이픈만 사용
* canonicalUrl은 반드시 "/blog/{slug}" 형식
* status는 "published"
* imageUrl과 ogImageUrl은 번들 대표 이미지 URL인 "${bundleImageUrl}"을 그대로 사용
* description은 블로그 카드와 상세 상단에 보이는 독자 친화 요약으로 작성 (80~140자 권장)
* seoTitle은 검색 유입을 고려해 핵심 일본어 표현/문법 키워드가 드러나도록 25~55자로 작성 (title과 다르게 검색 친화적으로 작성)
* seoDescription은 검색 결과 노출을 고려한 메타 설명으로 작성 (80~140자 권장)
* tags는 4~6개 (번들 주제/카테고리 관련 태그 포함, 각 tag.slug는 영문 소문자 kebab-case, tag.name은 한국어 태그명)
* readingMinutes는 3~6 사이의 정수

본문(content) 작성 규칙:

* content는 반드시 { "format": "markdown", "body": "..." } 구조를 사용
* 모바일 화면에서 표가 깨지지 않도록 마크다운 표(| ... |)는 절대 사용하지 말 것
* 글 제목과 동일한 # H1 제목은 생략하고, ## 대제목과 ### 문장 소제목으로만 구성할 것
* 본문 구성은 아래 2단계로 간결하고 콤팩트하게 작성할 것:
  1. **핵심 문법·어순 포인트 요약 (##)**: 이 번들 문장들을 이해하는 데 꼭 필요한 핵심 패턴 1~2가지를 인용구(> )와 짧은 설명(2~3문장)으로 요약
  2. **문장별 콤팩트 해설 (##)**: 수록된 모든 문장을 순서대로 다루되, 각 문장(### 번호. 일본어 문장)마다 아래 2~3줄 불릿으로만 짧고 명확하게 정리 (장황한 줄글 금지)
     - **뜻**: 자연스러운 한국어 의미
     - **어순·구조**: \`어절 단위로 쪼개어\` 의미 연결
     - **핵심 포인트**: 조사·활용·경어 등 퀴즈/어순 배열에서 헷갈리기 쉬운 핵심 1줄 팁
* 일본어 핵심 단어나 어절은 인라인 코드(\`표현\`)로 감싸 강조하고, 중요 키워드는 굵게(**강조**) 표시
* JSON 문자열 내부이므로 content.body의 줄바꿈은 반드시 \\n으로 이스케이프하고, 내부 큰따옴표는 \\"로 이스케이프할 것

출력 규칙:

* JSON 객체만 출력
* markdown 코드블록(\`\`\`json), 설명, 주석, trailing comma 금지
* 모든 key와 문자열은 double quote 사용
* 아래 스키마 외의 필드는 넣지 말 것

스키마:
{
    "bundleId": "${bundle.id}",
    "slug": "japanese-bundle-grammar-guide-example",
    "title": "${fixedBlogTitle}",
    "description": "이 번들에 수록된 일본어 회화 표현들의 어순 구조와 핵심 문법 포인트를 문장별로 간결하게 정리했습니다.",
    "category": {
        "slug": "bundle-guide",
        "name": "번들문장해설",
        "description": "NihonLingo 학습 번들의 문장 구조와 핵심 문법을 콤팩트하게 풀이한 해설"
    },
    "tags": [
        { "slug": "japanese-beginner", "name": "일본어 초보" },
        { "slug": "japanese-conversation", "name": "일본어 회화" },
        { "slug": "japanese-grammar", "name": "일본어 문법" },
        { "slug": "japanese-word-order", "name": "일본어 어순" }
    ],
    "imageUrl": "${bundleImageUrl}",
    "readingMinutes": 4,
    "status": "published",
    "seoTitle": "일본어 필수 회화 문장 문법·어순 핵심 해설",
    "seoDescription": "실전 일본어 회화 문장의 조사, 활용형, 어순 규칙을 문장별 콤팩트 해설로 빠르게 익혀 보세요.",
    "ogImageUrl": "${bundleImageUrl}",
    "canonicalUrl": "/blog/japanese-bundle-grammar-guide-example",
    "content": {
        "format": "markdown",
        "body": "이번 번들의 문장들이 어떤 어순과 문법 규칙으로 만들어졌는지 핵심만 빠르게 짚어봅니다. 구조를 이해하면 **단어 배열**과 **빈칸 채우기** 연습이 훨씬 쉬워집니다.\\n\\n## 핵심 문법 포인트\\n\\n> 일본어는 한국어와 어순이 매우 비슷하며, 명사 뒤의 조사(\`は\`, \`を\`, \`に\`)가 문장 속 역할을 결정합니다.\\n\\n주문이나 요청 문장에서는 \`〜をお願いします\`(〜을/를 부탁합니다) 패턴을 쓰면 정중하고 자연스럽게 의사를 전달할 수 있습니다.\\n\\n---\\n\\n## 문장별 핵심 해설\\n\\n### 1. カフェラテを一つお願いします。\\n\\n- **뜻:** 카페라테 한 잔 부탁드립니다.\\n- **어순·구조:** \`カフェラテを\` (카페라테를) + \`一つ\` (하나) + \`お願いします。\` (부탁드립니다)\\n- **핵심 포인트:** 목적어 조사 \`を\` 뒤에 수량사 \`一つ\`(ひとつ)를 바로 붙여 주문할 때 가장 자주 쓰는 패턴입니다."
    }
}`;

    try {
      await navigator.clipboard.writeText(promptText);
      setIsBlogPromptCopied(true);
      window.setTimeout(() => setIsBlogPromptCopied(false), 1800);
    } catch {
      alert('프롬프트 복사에 실패했습니다.');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedItems.length === 0) return;
    if (!confirm(`선택한 ${selectedItems.length}개의 아이템을 삭제하시겠습니까?`)) return;
    
    setIsBulkDeleting(true);
    try {
      await deleteBundleItemsBulk(bundle.id, selectedItems);
      
      // Update local state
      const remainingItems = currentItems
        .filter(item => !selectedItems.includes(item.id))
        .map((item, index) => ({ ...item, order_index: index }));
      
      setCurrentItems(remainingItems);
      setItemMappings(buildMappingsFromItems(remainingItems));
      setSelectedItems([]);
      setIsSelectMode(false);
      
      router.refresh();
      alert('성공적으로 삭제되었습니다.');
    } catch (e) {
      console.error(e);
      alert('삭제 중 오류가 발생했습니다.');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const toggleSelectItem = (id: string) => {
    setSelectedItems(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  return (
    <div className="md:ml-64 p-4 pb-24 md:p-8 md:pb-8 pt-20 md:pt-8 bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk min-h-screen transition-colors duration-300">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Navigation and Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <Link 
            href="/admin/bundles"
            className="inline-flex items-center gap-2 text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary dark:hover:text-editorial-darkPrimary transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            <span>번들 목록으로 돌아가기</span>
          </Link>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => {
                if (isEditing) {
                  handleCancelEdit();
                } else {
                  setIsEditing(true);
                }
              }}
              title={isEditing ? '취소' : '정보 수정'}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-xl transition-all ${isEditing ? 'bg-editorial-surfaceHigh dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted' : 'bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceLow dark:hover:bg-editorial-darkSurfaceHigh shadow-sm'}`}
            >
              {isEditing ? <X className="w-5 h-5" /> : <Edit2 className="w-5 h-5" />}
            </button>
            <button 
              disabled={isDeleting}
              onClick={handleDelete}
              title="번들 삭제"
              className="inline-flex items-center justify-center w-10 h-10 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-xl transition-all shadow-sm shadow-red-100 dark:shadow-none disabled:opacity-50"
            >
              {isDeleting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Publish Readiness Checklist Bar */}
        <div className="rounded-2xl border border-editorial-border dark:border-editorial-darkBorder bg-editorial-surface dark:bg-editorial-darkSurface px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                publishChecklist.imageReady
                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {publishChecklist.imageReady ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              대표 이미지 {publishChecklist.imageReady ? '완료' : '미등록'}
            </button>

            <button
              type="button"
              onClick={() => scrollToWordsSection(unverifiedWords.length > 0 ? 'unverified' : 'all')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                publishChecklist.wordsVerified
                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {publishChecklist.wordsVerified ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              {publishChecklist.wordsVerified ? '전원 검수 완료' : `미검수 단어 ${unverifiedWords.length}개`}
            </button>

            <button
              type="button"
              onClick={() => scrollToWordsSection('all')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                publishChecklist.studyWordsSelected
                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {publishChecklist.studyWordsSelected ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              {bundleWords.length === 0
                ? '연결 단어 없음'
                : studyWordIds.length > 0
                  ? `학습 단어 ${studyWordIds.length}개`
                  : '학습 단어 미선별'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {bundle.is_published ? (
              <>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <Globe className="w-3.5 h-3.5" />
                  공개 중
                </span>
                <button
                  type="button"
                  onClick={handleTogglePublish}
                  disabled={isTogglingPublish}
                  className="inline-flex items-center gap-1 rounded-xl border border-editorial-border dark:border-editorial-darkBorder px-3 py-1.5 text-xs font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceLow dark:hover:bg-editorial-darkSurfaceHigh transition disabled:opacity-50"
                >
                  {isTogglingPublish ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <EyeOff className="w-3.5 h-3.5" />}
                  비공개 전환
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleTogglePublish}
                disabled={isTogglingPublish}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition disabled:opacity-50 ${
                  publishChecklist.allReady
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-editorial-inkMuted hover:bg-editorial-ink dark:bg-editorial-darkSurfaceHigh dark:hover:bg-editorial-darkBorder'
                }`}
              >
                {isTogglingPublish ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
                공개 발행
              </button>
            )}
          </div>
        </div>

        {/* Bundle Info Card */}
        <div className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-3xl shadow-sm border border-editorial-border dark:border-editorial-darkBorder overflow-hidden">
          {isEditing ? (
            <div className="p-6 md:p-8 space-y-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-editorial-secondaryBg/70 dark:bg-editorial-darkSecondaryBg/40 text-editorial-primary dark:text-editorial-darkPrimary rounded-lg">
                  <Edit2 className="w-5 h-5" />
                </div>
                <h2 className="text-2xl font-bold text-editorial-ink dark:text-editorial-darkInk">번들 정보 수정</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">번들 제목 (KO)</label>
                  <input 
                    type="text"
                    value={editForm.title}
                    onChange={(e) => setEditForm({...editForm, title: e.target.value})}
                    placeholder="한국어 제목"
                    className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all text-editorial-ink dark:text-editorial-darkInk"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">Bundle Title (EN)</label>
                  <input 
                    type="text"
                    value={editForm.title_en}
                    onChange={(e) => setEditForm({...editForm, title_en: e.target.value})}
                    placeholder="English Title"
                    className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all text-editorial-ink dark:text-editorial-darkInk"
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-sm font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">설명 (KO)</label>
                  <textarea 
                    rows={2}
                    value={editForm.description}
                    onChange={(e) => setEditForm({...editForm, description: e.target.value})}
                    placeholder="한국어 설명"
                    className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none resize-none transition-all text-editorial-ink dark:text-editorial-darkInk"
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-sm font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">Description (EN)</label>
                  <textarea 
                    rows={2}
                    value={editForm.description_en}
                    onChange={(e) => setEditForm({...editForm, description_en: e.target.value})}
                    placeholder="English Description"
                    className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none resize-none transition-all text-editorial-ink dark:text-editorial-darkInk"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">카테고리</label>
                  <select 
                    value={editForm.category_id || ''}
                    onChange={(e) => setEditForm({...editForm, category_id: e.target.value || null})}
                    className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all appearance-none cursor-pointer text-editorial-ink dark:text-editorial-darkInk"
                  >
                    <option value="">카테고리 없음</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name} {cat.name_en ? `(${cat.name_en})` : ''}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">번들 타입</label>
                  <select 
                    value={editForm.type_id || ''}
                    onChange={(e) => setEditForm({...editForm, type_id: e.target.value || null})}
                    className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all appearance-none cursor-pointer text-editorial-ink dark:text-editorial-darkInk"
                  >
                    <option value="">타입 없음</option>
                    {bundleTypes.map(type => (
                      <option key={type.id} value={type.id}>
                        {type.name} {type.code ? `(${type.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">학습 레벨</label>
                  <select
                    value={editForm.level}
                    onChange={(e) => setEditForm({...editForm, level: parseInt(e.target.value) || 1})}
                    className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all appearance-none cursor-pointer text-editorial-ink dark:text-editorial-darkInk"
                  >
                    {!bundleLevelOptions.some((option) => option.value === Number(editForm.level)) && (
                      <option value={editForm.level}>{getBundleLevelDisplay(editForm.level, 'ko').label}</option>
                    )}
                    {bundleLevelOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-editorial-inkMuted ml-1">공개 상태</label>
                  <div className="flex items-center gap-6 py-2 ml-1">
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input 
                        type="radio"
                        checked={editForm.is_published}
                        onChange={() => setEditForm({...editForm, is_published: true})}
                        className="w-4 h-4 text-editorial-primary focus:ring-editorial-secondaryBg/70 cursor-pointer"
                      />
                      <span className="text-sm font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted group-hover:text-editorial-primary transition-colors">공개</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input 
                        type="radio"
                        checked={!editForm.is_published}
                        onChange={() => setEditForm({...editForm, is_published: false})}
                        className="w-4 h-4 text-editorial-primary focus:ring-editorial-secondaryBg/70 cursor-pointer"
                      />
                      <span className="text-sm font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted group-hover:text-amber-600 transition-colors">비공개</span>
                    </label>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold text-editorial-inkMuted ml-1">접근 등급</label>
                  <div className="flex items-center gap-6 py-2 ml-1">
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input
                        type="radio"
                        checked={editForm.access_level === 'free'}
                        onChange={() => setEditForm({...editForm, access_level: 'free'})}
                        className="w-4 h-4 text-editorial-primary focus:ring-editorial-secondaryBg/70 cursor-pointer"
                      />
                      <span className="text-sm font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted group-hover:text-emerald-600 transition-colors">무료</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <input
                        type="radio"
                        checked={editForm.access_level === 'premium'}
                        onChange={() => setEditForm({...editForm, access_level: 'premium'})}
                        className="w-4 h-4 text-editorial-primary focus:ring-editorial-secondaryBg/70 cursor-pointer"
                      />
                      <span className="text-sm font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted group-hover:text-orange-600 transition-colors">유료</span>
                    </label>
                  </div>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-sm font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted ml-1">연결된 문법·문장 해설 블로그 (Blog Post Slug)</label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <select
                      value={editForm.blog_post_slug || ''}
                      onChange={(e) => setEditForm({ ...editForm, blog_post_slug: e.target.value })}
                      className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all appearance-none cursor-pointer text-sm text-editorial-ink dark:text-editorial-darkInk"
                    >
                      <option value="">연결된 블로그 글 없음</option>
                      {blogPosts.map((post) => (
                        <option key={post.slug} value={post.slug}>
                          [{post.status === 'published' ? '발행됨' : post.status}] {post.title} ({post.slug})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editForm.blog_post_slug || ''}
                      onChange={(e) => setEditForm({ ...editForm, blog_post_slug: e.target.value })}
                      placeholder="또는 블로그 slug 직접 입력 (예: japanese-cafe-order-grammar)"
                      className="w-full px-4 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-2xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all font-mono text-xs text-editorial-ink dark:text-editorial-darkInk"
                    />
                  </div>
                  <p className="text-xs text-editorial-inkMuted ml-1">
                    연결된 블로그 글이 있으면 번들 상세 페이지 및 학습 플레이어에서 문법·표현 해설 링크가 표시됩니다.
                  </p>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-sm font-bold text-editorial-inkMuted ml-1">썸네일 이미지</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-1">
                    {/* Preview */}
                    <div className="relative aspect-video bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh rounded-2xl border border-editorial-border dark:border-editorial-darkBorder overflow-hidden flex items-center justify-center">
                      <Image
                        src={editForm.thumbnail_url || '/images/bundle-fallback.webp'}
                        alt="Thumbnail preview"
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                        priority
                      />
                      {isUploading && (
                        <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center">
                          <Loader2 className="w-6 h-6 text-editorial-primary animate-spin" />
                        </div>
                      )}
                    </div>
                    
                    {/* Upload Controls */}
                    <div className="md:col-span-2 space-y-3">
                      <div className="relative group">
                        <input 
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className="flex items-center justify-center gap-2 px-4 py-8 border-2 border-dashed border-editorial-border dark:border-editorial-darkBorder rounded-2xl group-hover:border-editorial-primary group-hover:bg-editorial-secondaryBg/60 dark:group-hover:bg-editorial-darkSecondaryBg/40 transition-all">
                          <UploadCloud className="w-6 h-6 text-editorial-inkMuted group-hover:text-editorial-primary" />
                          <span className="text-sm font-medium text-editorial-inkMuted group-hover:text-editorial-primary">
                            {isUploading ? '업로드 중...' : '이미지 파일을 선택하거나 드래그하세요'}
                          </span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-editorial-inkMuted uppercase tracking-widest ml-1">직접 URL 입력</span>
                        <input 
                          type="text"
                          placeholder="https://example.com/thumbnail.jpg"
                          value={editForm.thumbnail_url}
                          onChange={(e) => setEditForm({...editForm, thumbnail_url: e.target.value})}
                          className="w-full px-4 py-2.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-xl focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all font-mono text-xs text-editorial-ink dark:text-editorial-darkInk"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-sm font-bold text-editorial-inkMuted ml-1">학습 플레이어 기본 이미지</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-1">
                    <div className="relative aspect-video bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh rounded-2xl border border-editorial-border dark:border-editorial-darkBorder overflow-hidden flex items-center justify-center">
                      {editForm.image_url ? (
                        <Image
                          src={editForm.image_url}
                          alt="Player default preview"
                          fill
                          className="object-cover"
                          sizes="(max-width: 768px) 100vw, 33vw"
                        />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted" />
                      )}
                      {isUploadingBundleImage && (
                        <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center">
                          <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-2 space-y-3">
                      <div className="relative group">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleBundleImageFileChange}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className="flex items-center justify-center gap-2 px-4 py-8 border-2 border-dashed border-editorial-border dark:border-editorial-darkBorder rounded-2xl group-hover:border-emerald-400 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-900/20 transition-all">
                          <UploadCloud className="w-6 h-6 text-editorial-inkMuted group-hover:text-emerald-500" />
                          <span className="text-sm font-medium text-editorial-inkMuted group-hover:text-emerald-600">
                            {isUploadingBundleImage ? '업로드 중...' : '플레이어 기본 이미지를 선택하세요'}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs font-medium text-editorial-inkMuted">
                        아이템별 이미지가 없을 때 학습 플레이어에 표시됩니다.
                      </p>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-editorial-inkMuted uppercase tracking-widest ml-1">직접 URL 입력</span>
                        <input
                          type="text"
                          placeholder="https://example.com/player-image.jpg"
                          value={editForm.image_url}
                          onChange={(e) => setEditForm({...editForm, image_url: e.target.value})}
                          className="w-full px-4 py-2.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border dark:border-editorial-darkBorder rounded-xl focus:ring-2 focus:ring-emerald-100 dark:focus:ring-emerald-900/20 focus:border-emerald-400 dark:focus:border-emerald-500 outline-none transition-all font-mono text-xs text-editorial-ink dark:text-editorial-darkInk"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col">
              {/* 1. Thumbnail Row (Independent & Centered) */}
              <div className="p-6 md:p-8 pb-0 flex justify-center">
                <div className="relative w-full max-w-xl aspect-video rounded-3xl overflow-hidden shadow-xl border border-editorial-border dark:border-editorial-darkBorder shrink-0 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh">
                  <Image
                    src={bundle.thumbnail_url || '/images/bundle-fallback.webp'}
                    alt={bundle.title}
                    fill
                    className="object-cover animate-in fade-in duration-300"
                    sizes="(max-width: 768px) 100vw, 576px"
                    priority
                  />
                </div>
              </div>
              
              {/* 2. Content Row */}
              <div className="p-5 sm:p-8 md:p-12 pt-6 sm:pt-8">
                <div className="flex flex-wrap items-center gap-3 mb-6">
                  {bundle.bundle_category && (
                    <span className="px-3 py-1 bg-editorial-secondaryBg/70 dark:bg-editorial-darkSecondaryBg/60 text-editorial-primary dark:text-editorial-darkPrimary rounded-full text-[10px] font-extrabold uppercase tracking-wider">
                      {bundle.bundle_category.name}
                    </span>
                  )}
                  <span className="px-2 py-1 bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted rounded-lg text-[10px] font-bold">
                    {getBundleLevelDisplay(bundle.level, 'ko').shortLabel}
                  </span>
                  {bundle.is_published ? (
                    <span className="px-2 py-1 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-lg text-[10px] font-bold">
                      공개됨
                    </span>
                  ) : (
                    <span className="px-2 py-1 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-lg text-[10px] font-bold">
                      비공개
                    </span>
                  )}
                  <span className={`px-2 py-1 rounded-lg text-[10px] font-bold ${bundle.access_level === 'premium' ? 'bg-orange-50 text-orange-600 dark:bg-orange-900/30 dark:text-orange-300' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300'}`}>
                    {bundle.access_level === 'premium' ? '유료' : '무료'}
                  </span>
                </div>
                
                <h1 className="font-editorial text-2xl md:text-3xl font-semibold text-editorial-ink dark:text-editorial-darkInk mb-2 tracking-tight">{bundle.title}</h1>
                {bundle.title_en && <p className="text-lg text-editorial-inkMuted dark:text-editorial-darkInkMuted font-bold mb-8">{bundle.title_en}</p>}
                
                <div className="space-y-6 mb-12">
                  <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted text-lg leading-relaxed">
                    {bundle.description || '추가 설명이 없습니다.'}
                  </p>
                  {bundle.description_en && (
                    <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted text-base italic leading-relaxed border-l-4 border-editorial-border dark:border-editorial-darkBorder pl-6 py-2">
                      {bundle.description_en}
                    </p>
                  )}
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-sm pt-8 border-t border-editorial-border/60 dark:border-editorial-darkBorder">
                  <div className="flex flex-col">
                    <span className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-bold mb-1 uppercase tracking-widest text-[10px]">생성일</span>
                    <span className="font-bold text-editorial-ink dark:text-editorial-darkInk">{formatDate(bundle.created_at)}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-bold mb-1 uppercase tracking-widest text-[10px]">학습 컨텐츠</span>
                    <span className="font-bold text-editorial-ink dark:text-editorial-darkInk">{currentItems.length}개 아이템</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-bold mb-1 uppercase tracking-widest text-[10px]">최종 수정</span>
                    <span className="font-bold text-editorial-ink dark:text-editorial-darkInk">{formatDate(bundle.updated_at)}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-bold mb-1 uppercase tracking-widest text-[10px]">언어</span>
                    <span className="font-bold text-editorial-ink dark:text-editorial-darkInk">Japanese</span>
                  </div>
                </div>
                <div className="mt-6 pt-6 border-t border-editorial-border/60 dark:border-editorial-darkBorder flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-bold uppercase tracking-widest text-[10px]">문장·문법 해설 블로그:</span>
                    {bundle.blog_post_slug ? (
                      <Link
                        href={`/blog/${bundle.blog_post_slug}?bundleId=${bundle.id}`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        <span>
                          {blogPosts.find((p) => p.slug === bundle.blog_post_slug)?.title || `/blog/${bundle.blog_post_slug}`}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    ) : (
                      <span className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">미연결 (우측 상단 수정 버튼에서 연결 가능)</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyBlogExplanationPrompt()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition"
                    >
                      {isBlogPromptCopied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                      {isBlogPromptCopied ? '해설 프롬프트 복사됨' : '해설 블로그 프롬프트 복사'}
                    </button>
                    <Link
                      href="/admin/blog/new"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted text-xs font-bold hover:bg-editorial-surfaceLow dark:hover:bg-editorial-darkSurfaceHigh transition"
                    >
                      블로그 글쓰기
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Image Mapper Section (Edit Mode) */}
        {isEditing && (
          <div className="space-y-4">
            <BundleImageMapper 
              items={currentItems} 
              onItemsUpdate={(newMappings) => setItemMappings(newMappings)} 
              uploadFolder={`bundles/${bundle.id}/items`}
            />
            {/* Buttons moved here */}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
              <button 
                onClick={handleCancelEdit}
                className="w-full sm:w-auto px-6 sm:px-8 py-3.5 bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted font-bold rounded-2xl hover:bg-editorial-surfaceHigh dark:hover:bg-editorial-darkSurfaceHigh transition-all active:scale-95"
              >
                취소
              </button>
              <button 
                disabled={isLoading}
                onClick={handleUpdate}
                className="w-full sm:w-auto px-6 sm:px-8 py-3.5 bg-editorial-primary text-white font-bold rounded-2xl hover:bg-editorial-primaryHover transition-all shadow-lg shadow-editorial-ink/10 dark:shadow-none flex items-center justify-center gap-2 active:scale-95"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                모든 변경사항 저장
              </button>
            </div>
          </div>
        )}

        {/* Bundle Items Section */}
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-bold text-editorial-ink dark:text-editorial-darkInk flex items-center gap-2">
              <Book className="w-5 h-5 text-editorial-primary" />
              번들 아이템 구성
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {isSortMode ? (
                <>
                  <button 
                    disabled={isSavingOrder}
                    onClick={cancelSortMode}
                    className="px-4 py-2 bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted text-xs font-bold rounded-xl hover:bg-editorial-surfaceHigh dark:hover:bg-editorial-darkSurfaceHigh transition-all disabled:opacity-50"
                  >
                    취소
                  </button>
                  <button 
                    disabled={isSavingOrder}
                    onClick={handleSaveOrder}
                    className="px-4 py-2 bg-editorial-primary text-white text-xs font-bold rounded-xl hover:bg-editorial-primaryHover transition-all disabled:opacity-50 flex items-center gap-2"
                  >
                    {isSavingOrder ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                    순서 저장
                  </button>
                </>
              ) : isSelectMode ? (
                <>
                  <button 
                    disabled={selectedItems.length === 0 || isBulkDeleting}
                    onClick={handleBulkDelete}
                    className="px-4 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs font-bold rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 transition-all disabled:opacity-50 flex items-center gap-2"
                  >
                    {isBulkDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    삭제 ({selectedItems.length})
                  </button>
                  <button 
                    onClick={() => {
                      setIsSelectMode(false);
                      setSelectedItems([]);
                    }}
                    className="px-4 py-2 bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted text-xs font-bold rounded-xl hover:bg-editorial-surfaceHigh dark:hover:bg-editorial-darkSurfaceHigh transition-all"
                  >
                    취소
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => void handleCopySourceSentences()}
                    disabled={orderedSourceSentences.length === 0}
                    className="px-4 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted text-xs font-bold rounded-xl hover:bg-editorial-surfaceLow dark:hover:bg-editorial-darkSurfaceHigh transition-all shadow-sm flex items-center gap-2 disabled:opacity-50"
                    title="원문 문장 순서대로 복사"
                  >
                    {isSentenceListCopied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {isSentenceListCopied ? '복사됨' : '원문 복사'}
                  </button>
                  <button 
                    onClick={enterSortMode}
                    className="px-4 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted text-xs font-bold rounded-xl hover:bg-editorial-surfaceLow dark:hover:bg-editorial-darkSurfaceHigh transition-all shadow-sm flex items-center gap-2"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                    정렬
                  </button>
                  <button 
                    onClick={() => setIsSelectMode(true)}
                    className="px-4 py-2 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted text-xs font-bold rounded-xl hover:bg-editorial-surfaceLow dark:hover:bg-editorial-darkSurfaceHigh transition-all shadow-sm"
                  >
                    선택
                  </button>
                </>
              )}
            </div>
          </div>

          {(isSortMode ? sortableItems : currentItems).length === 0 ? (
            <div className="bg-editorial-surface dark:bg-editorial-darkSurface p-20 rounded-3xl border border-dashed border-editorial-border dark:border-editorial-darkBorder text-center">
              <div className="w-16 h-16 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh rounded-full flex items-center justify-center mx-auto mb-4">
                <Book className="w-8 h-8 text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted" />
              </div>
              <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-medium">이 번들에는 아직 아이템이 없습니다.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {(isSortMode ? sortableItems : currentItems).map((item, idx) => {
                const sentenceWords = getSentenceWords(item);

                return (
                <div 
                  key={item.id} 
                  draggable={isSortMode}
                  onDragStart={(e) => {
                    if (!isSortMode) return;
                    setDraggedItemId(item.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (!isSortMode) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(e) => {
                    if (!isSortMode) return;
                    e.preventDefault();
                    handleSortDrop(idx);
                  }}
                  onDragEnd={() => setDraggedItemId(null)}
                  onClick={() => isSelectMode && toggleSelectItem(item.id)}
                  className={`bg-editorial-surface dark:bg-editorial-darkSurface p-4 sm:p-5 rounded-2xl sm:rounded-3xl border ${selectedItems.includes(item.id) ? 'border-editorial-primary ring-2 ring-editorial-secondaryBg/60' : draggedItemId === item.id ? 'border-editorial-primary/50 opacity-60' : 'border-editorial-border dark:border-editorial-darkBorder'} shadow-sm hover:shadow-md transition-all flex items-start gap-3 sm:gap-4 group ${isSortMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                >
                  {isSortMode ? (
                    <div className="flex-shrink-0 flex flex-col items-center gap-2">
                      <div className="w-10 h-10 bg-editorial-secondaryBg/70 dark:bg-editorial-darkSecondaryBg/40 text-editorial-primary rounded-2xl flex items-center justify-center">
                        <GripVertical className="w-5 h-5" />
                      </div>
                      <div className="flex gap-1">
                        <button
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSortableItem(idx, idx - 1);
                          }}
                          className="p-1.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted hover:text-editorial-primary rounded-lg disabled:opacity-30"
                          title="위로 이동"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          disabled={idx === sortableItems.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSortableItem(idx, idx + 1);
                          }}
                          className="p-1.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted hover:text-editorial-primary rounded-lg disabled:opacity-30"
                          title="아래로 이동"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : isSelectMode ? (
                    <div className={`flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center transition-all ${selectedItems.includes(item.id) ? 'bg-editorial-primary text-white' : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted/60'}`}>
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                  ) : (
                    <div className="flex-shrink-0 w-10 h-10 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh group-hover:bg-editorial-secondaryBg/60 dark:group-hover:bg-editorial-darkSecondaryBg/40 group-hover:text-editorial-primary rounded-2xl flex items-center justify-center text-editorial-inkMuted dark:text-editorial-darkInkMuted font-black transition-colors">
                      {(idx + 1).toString().padStart(2, '0')}
                    </div>
                  )}
                  
                    <div className="flex-1 min-w-0">
                      {item.words ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-editorial-secondaryBg/70 dark:bg-editorial-darkSecondaryBg/40 text-editorial-primary dark:text-editorial-darkPrimary rounded text-[10px] font-black uppercase">
                                <Tag className="w-3 h-3" />
                                WORD
                              </span>
                              <span className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted uppercase font-bold tracking-tighter">{item.words.lang_code}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {item.words.audio_url && (
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playAudio(item.words.audio_url);
                                  }}
                                  className="p-1.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-secondaryBg/60 dark:hover:bg-editorial-darkSecondaryBg/50 hover:text-editorial-primary rounded-lg transition-colors"
                                  title="재생"
                                >
                                  <Volume2 className="w-4 h-4" />
                                </button>
                              )}
                              <Link 
                                href={`/admin/words/${item.words.id}`}
                                className="p-1.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceMid dark:hover:bg-editorial-darkSurfaceHigh hover:text-editorial-ink dark:hover:text-editorial-darkInk rounded-lg transition-colors"
                                title="상세 정보"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </Link>
                            </div>
                          </div>
                          <h3 className="text-lg font-bold text-editorial-ink dark:text-editorial-darkInk tracking-tight">{item.words.word}</h3>
                          <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-medium">{getMeaningDisplay(item.words.meaning_ko)}</p>
                        </div>
                      ) : item.sentences ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded text-[10px] font-black uppercase">
                                <MessageCircle className="w-3 h-3" />
                                SENTENCE
                              </span>
                              {(item.speaker_key || item.speaker_name || item.speaker_role) && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 rounded text-[10px] font-black">
                                  {item.speaker_key && (
                                    <span className="uppercase">{item.speaker_key}</span>
                                  )}
                                  {item.speaker_name && (
                                    <span>{item.speaker_name}</span>
                                  )}
                                  {item.speaker_role && (
                                    <span className="text-amber-500/70 dark:text-amber-300/70">({item.speaker_role})</span>
                                  )}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTtsModalItem(item);
                                }}
                                className="p-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 rounded-lg transition-colors"
                                title="번들 아이템 음성 재생성"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                              {(item.audio_url || item.sentences.audio_url) && (
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playAudio(item.audio_url || item.sentences.audio_url);
                                  }}
                                  className="p-1.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-secondaryBg/60 dark:hover:bg-editorial-darkSecondaryBg/50 hover:text-editorial-primary rounded-lg transition-colors"
                                  title={item.audio_url ? '번들 아이템 오디오 재생' : '문장 오디오 재생'}
                                >
                                  <Volume2 className="w-4 h-4" />
                                </button>
                              )}
                              <Link 
                                href={`/admin/sentences/${item.sentences.id}`}
                                className="p-1.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceMid dark:hover:bg-editorial-darkSurfaceHigh hover:text-editorial-ink dark:hover:text-editorial-darkInk rounded-lg transition-colors"
                                title="상세 정보"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </Link>
                            </div>
                          </div>
                          <h3 className="text-lg font-bold text-editorial-ink dark:text-editorial-darkInk tracking-tight leading-snug">{item.sentences.sentence}</h3>
                          <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-medium leading-snug">{item.sentences.translation}</p>
                          {item.sentences.translation_en && (
                            <p className="text-xs text-editorial-primary/75 dark:text-editorial-darkPrimary/75 font-medium italic leading-snug mt-1 flex items-center gap-1">
                              <span className="w-1 h-1 bg-editorial-primary/35 dark:bg-editorial-darkPrimary/45 rounded-full" />
                              {item.sentences.translation_en}
                            </p>
                          )}
                          {sentenceWords.length > 0 && (
                            <div className="mt-4 border-t border-editorial-border dark:border-editorial-darkBorder pt-3">
                              <div className="mb-2 flex items-center justify-between text-[10px] font-black uppercase text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                                <div className="flex items-center gap-1.5">
                                  <Book className="w-3 h-3" />
                                  연결 단어 {sentenceWords.length}
                                </div>
                                {studyWordIds.length > 0 && (
                                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                    학습 대상 {sentenceWords.filter((w: any) => studyWordIds.includes(w.id)).length}개
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {sentenceWords.map((word: any) => {
                                  const isStudyWord = studyWordIds.includes(word.id);
                                  return (
                                    <Link
                                      href={`/admin/words/${word.id}`}
                                      key={word.id}
                                      onClick={(e) => e.stopPropagation()}
                                      className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-black transition-colors ${
                                        isStudyWord
                                          ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100'
                                          : 'border-editorial-border dark:border-editorial-darkBorder bg-editorial-surfaceLow/70 dark:bg-editorial-darkSurfaceHigh/60 text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:border-editorial-primary/35 hover:bg-editorial-secondaryBg/60 hover:text-editorial-primary'
                                      }`}
                                      title={getMeaningDisplay(word.meaning_ko)}
                                    >
                                      {word.word}
                                      {isStudyWord && (
                                        <span className="inline-flex items-center justify-center rounded-full bg-emerald-500 text-white text-[9px] px-1 py-0.2 leading-none font-bold">
                                          학습
                                        </span>
                                      )}
                                    </Link>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="py-2 text-editorial-inkMuted italic">데이터 정보 없음</div>
                      )}

                      {!isEditing && item.image_url && (
                        <div className="mt-3 relative w-32 aspect-video rounded-xl overflow-hidden border border-editorial-border dark:border-editorial-darkBorder">
                          <Image src={item.image_url} alt="Item" fill className="object-cover" sizes="128px" />
                        </div>
                      )}
                    </div>
                </div>
                );
              })}
            </div>
          )}
        </div>

        {ttsModalItem && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 px-4">
            <div className="w-full max-w-lg rounded-2xl bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-editorial-border dark:border-editorial-darkBorder px-5 py-4">
                <div className="min-w-0">
                  <h3 className="text-base font-black text-editorial-ink dark:text-editorial-darkInk">번들 아이템 음성 재생성</h3>
                  <p className="mt-1 text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted line-clamp-2">
                    {ttsModalItem.sentences?.sentence}
                  </p>
                </div>
                <button
                  onClick={() => setTtsModalItem(null)}
                  disabled={isRegeneratingItemAudio}
                  className="p-2 rounded-xl bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted hover:text-editorial-ink dark:hover:text-editorial-darkInk disabled:opacity-50"
                  title="닫기"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-5 py-5">
                <TTSSettingsFields
                  value={itemTtsOptions}
                  onChange={setItemTtsOptions}
                  variant="modal"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-editorial-border dark:border-editorial-darkBorder px-5 py-4">
                <button
                  onClick={() => setTtsModalItem(null)}
                  disabled={isRegeneratingItemAudio}
                  className="px-4 py-2 rounded-xl bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted text-sm font-bold hover:bg-editorial-surfaceHigh dark:hover:bg-editorial-darkSurfaceHigh disabled:opacity-50"
                >
                  취소
                </button>
                <button
                  onClick={handleRegenerateItemAudio}
                  disabled={isRegeneratingItemAudio}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-editorial-primary text-white text-sm font-bold hover:bg-editorial-primaryHover disabled:opacity-50"
                >
                  {isRegeneratingItemAudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                  재생성
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Key Vocabulary / Study Words Section */}
        <div id="bundle-words-section" className="space-y-4 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-editorial-ink dark:text-editorial-darkInk flex items-center gap-2">
                  <Book className="w-5 h-5 text-editorial-primary" />
                  학습 대상 단어 관리
                </h2>
                {studyWordIds.length > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    학습 대상 {studyWordIds.length}개 / 후보 {bundleWords.length}개
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/80 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                    미선별 (전체 {bundleWords.length}개 출제 중)
                  </span>
                )}
                {bundleWords.length > 0 && (
                  unverifiedWords.length > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/80 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                      <AlertCircle className="w-3.5 h-3.5" />
                      미검수 {unverifiedWords.length}개
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      전원 검수 완료
                    </span>
                  )
                )}
              </div>
              <p className="mt-1 text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                번들 문장에 연결된 단어의 검수와 실제 프랙티스(퀴즈/플래시카드/스펠링) 출제용 핵심 단어 선별을 한곳에서 진행합니다.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
              {autoVerification.savedSessionSummary && !isEditingStudyWords && (
                <div className="inline-flex items-center overflow-hidden rounded-xl border border-editorial-border bg-editorial-tertiaryBg/60 dark:border-editorial-darkBorder dark:bg-editorial-darkTertiaryBg/35">
                  <button
                    type="button"
                    onClick={() => void autoVerification.resumeSavedSession()}
                    disabled={autoVerification.isScanning || autoVerification.isSaving || autoVerification.isBulkSaving}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-editorial-tertiaryInk transition hover:opacity-80 disabled:opacity-50 dark:text-editorial-darkTertiaryInk"
                  >
                    검수 이어하기 ({autoVerification.savedSessionSummary.unresolvedCount}건)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('저장된 검수 세션을 삭제하시겠습니까?')) {
                        void autoVerification.discardSavedSession();
                      }
                    }}
                    title="저장된 검수 세션 삭제"
                    aria-label="저장된 검수 세션 삭제"
                    className="border-l border-editorial-border px-2 py-2 text-editorial-inkMuted transition hover:bg-red-50 hover:text-red-700 dark:border-editorial-darkBorder dark:text-editorial-darkInkMuted dark:hover:bg-red-950/40 dark:hover:text-red-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {unverifiedWords.length > 0 && !isEditingStudyWords && (
                <button
                  type="button"
                  onClick={() => setIsAutoVerifyModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-editorial-primary text-white shadow-sm hover:bg-editorial-primaryHover transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  미검수 AI 검수 ({unverifiedWords.length})
                </button>
              )}
              {isEditingStudyWords ? (
                <>
                  <button
                    type="button"
                    onClick={handleCancelEditWords}
                    disabled={isSavingStudyWords || isRecommendingStudyWords}
                    className="px-3.5 py-2 text-xs font-bold rounded-xl border border-editorial-border dark:border-editorial-darkBorder bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInk hover:bg-editorial-surfaceLow dark:hover:bg-editorial-darkSurfaceHigh transition"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveStudyWords}
                    disabled={isSavingStudyWords || isRecommendingStudyWords}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 text-white shadow-sm hover:bg-emerald-500 transition disabled:opacity-50"
                  >
                    {isSavingStudyWords ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        저장 중...
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        선택 완료 ({selectedWordIds.size}개 저장)
                      </>
                    )}
                  </button>
                </>
              ) : (
                <>
                  {bundleWords.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleRecommendStudyWords()}
                      disabled={isRecommendingStudyWords}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-editorial-primary/35 dark:border-editorial-darkPrimary/40 bg-editorial-surface dark:bg-editorial-darkSurface text-editorial-secondaryInk dark:text-editorial-darkPrimary hover:bg-editorial-secondaryBg/60 dark:hover:bg-editorial-darkSecondaryBg/40 transition disabled:opacity-50"
                    >
                      {isRecommendingStudyWords ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      AI 핵심 단어 추천
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleStartEditWords}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-editorial-primary text-white shadow-sm hover:bg-editorial-primaryHover transition"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    학습 단어 편집
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Edit Mode Control Toolbar */}
          {isEditingStudyWords && (
            <div className="rounded-2xl border border-editorial-primary/35 dark:border-editorial-darkPrimary/35 bg-editorial-secondaryBg/35 dark:bg-editorial-darkSecondaryBg/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-bold text-editorial-ink dark:text-editorial-darkSecondaryInk">
                  학습 단어로 등록할 단어를 클릭하거나 체크하세요 ({selectedWordIds.size} / {bundleWords.length}개 선택됨)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={recommendModelProvider}
                    onChange={(e) => setRecommendModelProvider(e.target.value as AutoVerifyModelProvider)}
                    disabled={isRecommendingStudyWords}
                    className="px-2.5 py-1.5 rounded-lg border border-editorial-primary/35 dark:border-editorial-darkPrimary/40 bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInk"
                    aria-label="추천 모델 선택"
                  >
                    {AUTO_VERIFY_MODEL_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>{option.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleRecommendStudyWords()}
                    disabled={isRecommendingStudyWords || bundleWords.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-editorial-primary text-white text-xs font-bold hover:bg-editorial-primaryHover transition disabled:opacity-50"
                  >
                    {isRecommendingStudyWords ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        추천 분석 중...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        AI 핵심 단어 추천
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleExcludeBasicWords}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-editorial-primary/35 dark:border-editorial-darkPrimary/40 bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-xs font-bold text-editorial-secondaryInk dark:text-editorial-darkPrimary hover:bg-editorial-secondaryBg dark:hover:bg-editorial-darkSecondaryBg/70 transition"
                    title="el, la, de, yo, sí 등 극초급 기능어 자동 제외"
                  >
                    기본어 자동 제외
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAllWords}
                    className="px-2.5 py-1.5 rounded-lg border border-editorial-border dark:border-editorial-darkBorder bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceMid transition"
                  >
                    전체 선택
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAllWords}
                    className="px-2.5 py-1.5 rounded-lg border border-editorial-border dark:border-editorial-darkBorder bg-editorial-surface dark:bg-editorial-darkSurfaceHigh text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceMid transition"
                  >
                    전체 해제
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Search & Filter Bar */}
          {sortedWords.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 rounded-xl bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh p-1 text-xs font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <button
                  type="button"
                  onClick={() => setWordFilter('all')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    wordFilter === 'all'
                      ? 'bg-editorial-surface dark:bg-editorial-darkSurface text-editorial-ink dark:text-editorial-darkInk shadow-sm'
                      : 'hover:text-editorial-ink dark:hover:text-editorial-darkInk'
                  }`}
                >
                  전체 ({sortedWords.length})
                </button>
                <button
                  type="button"
                  onClick={() => setWordFilter('selected')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    wordFilter === 'selected'
                      ? 'bg-editorial-surface dark:bg-editorial-darkSurface text-emerald-700 dark:text-emerald-400 shadow-sm'
                      : 'hover:text-emerald-600 dark:hover:text-emerald-400'
                  }`}
                >
                  학습 대상 ({isEditingStudyWords ? selectedWordIds.size : studyWordIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setWordFilter('unselected')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    wordFilter === 'unselected'
                      ? 'bg-editorial-surface dark:bg-editorial-darkSurface text-editorial-ink dark:text-editorial-darkInk shadow-sm'
                      : 'hover:text-editorial-ink dark:hover:text-editorial-darkInk'
                  }`}
                >
                  미선택 ({sortedWords.length - (isEditingStudyWords ? selectedWordIds.size : studyWordIds.length)})
                </button>
                <button
                  type="button"
                  onClick={() => setWordFilter('unverified')}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    wordFilter === 'unverified'
                      ? 'bg-editorial-surface dark:bg-editorial-darkSurface text-amber-700 dark:text-amber-400 shadow-sm'
                      : 'hover:text-amber-600 dark:hover:text-amber-400'
                  }`}
                >
                  미검수 ({unverifiedWords.length})
                </button>
              </div>

              <div className="relative max-w-xs w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-editorial-inkMuted" />
                <input
                  type="text"
                  value={wordSearch}
                  onChange={(e) => setWordSearch(e.target.value)}
                  placeholder="단어 또는 뜻 검색..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-editorial-border dark:border-editorial-darkBorder bg-editorial-surface dark:bg-editorial-darkSurface text-xs text-editorial-ink dark:text-editorial-darkInk placeholder-editorial-inkMuted/60 focus:outline-none focus:ring-2 focus:ring-editorial-secondaryBg/70"
                />
              </div>
            </div>
          )}

          {sortedWords.length === 0 ? (
            <div className="bg-editorial-surface dark:bg-editorial-darkSurface p-12 rounded-3xl border border-dashed border-editorial-border dark:border-editorial-darkBorder text-center">
              <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted font-medium">연결된 단어가 없습니다.</p>
            </div>
          ) : displayedWords.length === 0 ? (
            <div className="bg-editorial-surface dark:bg-editorial-darkSurface p-8 rounded-3xl border border-editorial-border dark:border-editorial-darkBorder text-center">
              <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted text-sm">조건에 맞는 단어가 없습니다.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {displayedWords.map((w) => {
                const isSelected = isEditingStudyWords
                  ? selectedWordIds.has(w.id)
                  : studyWordIds.includes(w.id);
                const otherCount = otherBundleStudyCounts[w.id] || 0;
                const recommendReason = isEditingStudyWords ? recommendedReasons[w.id] : undefined;

                return (
                  <div
                    key={w.id}
                    onClick={() => {
                      if (isEditingStudyWords) {
                        handleToggleWord(w.id);
                      }
                    }}
                    className={`bg-editorial-surface dark:bg-editorial-darkSurface p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all h-full flex flex-col ${
                      isEditingStudyWords
                        ? isSelected
                          ? 'border-emerald-500 dark:border-emerald-600 bg-emerald-50/20 dark:bg-emerald-950/20 cursor-pointer shadow-sm ring-1 ring-emerald-500/30'
                          : 'border-editorial-border dark:border-editorial-darkBorder hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/40 cursor-pointer opacity-75'
                        : isSelected
                        ? 'border-emerald-300 dark:border-emerald-800/80 shadow-sm'
                        : 'border-editorial-border dark:border-editorial-darkBorder/80 opacity-80'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2 mb-2 sm:mb-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {isEditingStudyWords && (
                          <span className="shrink-0 text-emerald-600 dark:text-emerald-400">
                            {isSelected ? (
                              <CheckSquare className="w-5 h-5 fill-emerald-100 dark:fill-emerald-950 text-emerald-600" />
                            ) : (
                              <Square className="w-5 h-5 text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted" />
                            )}
                          </span>
                        )}
                        <span className="text-base sm:text-lg font-bold text-editorial-ink dark:text-editorial-darkInk tracking-tight truncate">
                          {w.word}
                        </span>
                        <div className="flex gap-1 shrink-0">
                          {(w.pos || []).map((p: string, i: number) => (
                            <span key={i} className="bg-editorial-secondaryBg/70 dark:bg-editorial-darkSecondaryBg/60 text-editorial-primary dark:text-editorial-darkPrimary px-1.5 py-0.5 rounded text-[10px] font-bold uppercase">
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!w.is_verified && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                            미검수
                          </span>
                        )}
                        {!isEditingStudyWords && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isSelected
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-editorial-surfaceMid text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
                          }`}>
                            {isSelected ? '✓ 학습 대상' : '후보'}
                          </span>
                        )}
                        <Link
                          href={`/admin/words/${w.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceMid dark:hover:bg-editorial-darkSurfaceHigh hover:text-editorial-ink dark:hover:text-editorial-darkInk rounded-lg transition-colors"
                          title="단어 상세 열기"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        {w.audio_url && (
                          <button 
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              playAudio(w.audio_url);
                            }}
                            className="p-1.5 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-secondaryBg/60 dark:hover:bg-editorial-darkSecondaryBg/50 hover:text-editorial-primary rounded-lg transition-colors"
                            title="발음 듣기"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      {otherCount > 0 && (
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            otherCount >= 3
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                              : 'bg-editorial-surfaceMid text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
                          }`}
                        >
                          타 번들 {otherCount}곳
                        </span>
                      )}
                      {recommendReason && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-editorial-secondaryBg/70 text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg/60 dark:text-editorial-darkPrimary px-2 py-0.5 text-[10px] font-bold">
                          <Sparkles className="w-3 h-3" />
                          {recommendReason}
                        </span>
                      )}
                    </div>

                    <div className="mt-auto pt-2 border-t border-editorial-border/60 dark:border-editorial-darkBorder/50">
                      <p className="text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold">{getMeaningDisplay(w.meaning_ko)}</p>
                      {w.meaning_en && (
                        <p className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted italic mt-0.5">{getMeaningDisplay(w.meaning_en)}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {isAutoVerifyModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-editorial-border bg-editorial-surface p-5 shadow-xl dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
            <div className="mb-4">
              <h3 className="text-lg font-bold text-editorial-ink dark:text-editorial-darkInk">번들 미검수 단어 AI 검수</h3>
              <p className="mt-1 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                이 번들의 미검수 단어 {unverifiedWords.length}개 중 {bundleAutoVerifyRequestSize}개를 스캔합니다.
              </p>
              {bundleAutoVerifyRequestSize > MAX_VERIFY_BATCH_SIZE && (
                <p className="mt-1 text-xs text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk">
                  {MAX_VERIFY_BATCH_SIZE}개씩 나누어 순차 스캔하며, 청크 완료 시마다 자동 저장됩니다.
                </p>
              )}
              {autoVerification.savedSessionSummary && (
                <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                  새 검수를 시작하면 저장된 이전 검수 세션({autoVerification.savedSessionSummary.unresolvedCount}건 미처리)이 교체됩니다.
                </p>
              )}
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-editorial-surfaceLow p-2.5 dark:bg-editorial-darkSurfaceHigh/60">
              <span className="text-xs font-bold text-editorial-inkMuted dark:text-editorial-darkInkMuted">한 번에 스캔할 개수</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {([5, 10, 20, 'all'] as AutoVerifyBatchSize[]).map((size) => (
                  <button
                    key={String(size)}
                    type="button"
                    onClick={() => autoVerification.setBatchSize(size)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      autoVerification.batchSize === size
                        ? 'bg-editorial-primary text-white'
                        : 'bg-editorial-surface text-editorial-inkMuted hover:bg-editorial-surfaceMid dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted'
                    }`}
                  >
                    {size === 'all' ? `전체 (${unverifiedWords.length}개)` : `${size}개`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {AUTO_VERIFY_MODEL_OPTIONS.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                    autoVerifyModelProvider === option.id
                      ? 'border-editorial-primary/50 bg-editorial-secondaryBg/70 dark:border-editorial-darkPrimary/45 dark:bg-editorial-darkSecondaryBg/40'
                      : 'border-editorial-border bg-editorial-surface hover:bg-editorial-surfaceLow dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:hover:bg-editorial-darkSurfaceHigh'
                  }`}
                >
                  <input
                    type="radio"
                    name="bundle-auto-verify-model-provider"
                    value={option.id}
                    checked={autoVerifyModelProvider === option.id}
                    onChange={() => setAutoVerifyModelProvider(option.id)}
                    className="mt-1 h-4 w-4 border-editorial-border text-editorial-primary focus:ring-editorial-secondaryBg/70"
                  />
                  <span>
                    <span className="block text-sm font-bold text-editorial-ink dark:text-editorial-darkInk">{option.name}</span>
                    <span className="block text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">{option.description}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAutoVerifyModalOpen(false)}
                disabled={autoVerification.isScanning}
                className="rounded-xl border border-editorial-border px-4 py-2 text-sm font-semibold text-editorial-inkMuted transition hover:bg-editorial-surfaceLow disabled:opacity-50 dark:border-editorial-darkBorder dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAutoVerifyModalOpen(false);
                  void autoVerification.start(autoVerifyModelProvider);
                }}
                disabled={unverifiedWords.length === 0 || autoVerification.isScanning}
                className="rounded-xl bg-editorial-primary px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-editorial-primaryHover disabled:opacity-50"
              >
                검수 시작
              </button>
            </div>
          </div>
        </div>
      )}

      {autoVerification.isOpen && (
        <AutoVerifyWizard
          isOpen={autoVerification.isOpen}
          onClose={() => {
            autoVerification.setIsOpen(false);
            router.refresh();
          }}
          isScanning={autoVerification.isScanning}
          results={autoVerification.results}
          currentWizardIndex={autoVerification.currentIndex}
          setCurrentWizardIndex={autoVerification.setCurrentIndex}
          handleWizardAction={autoVerification.applyAction}
          loading={autoVerification.isSaving}
          decisionsByWordId={autoVerification.decisionsByWordId}
          onBulkApproveSafe={autoVerification.bulkApproveSafe}
          onRetryItem={autoVerification.retryItem}
          isBulkSaving={autoVerification.isBulkSaving}
          retryingWordId={autoVerification.retryingWordId}
          scanProgress={autoVerification.scanProgress}
          onStopScanning={autoVerification.stopScanning}
          hasPersistedSession={autoVerification.hasPersistedSession}
        />
      )}
    </div>
  );
}

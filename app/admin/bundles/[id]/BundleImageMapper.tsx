'use client';

import { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { ImageIcon, Trash2, Plus, Loader2, Check, X } from 'lucide-react';
import { uploadThumbnail, deleteFileFromPublicUrl, listPublicUrlsInFolder } from '@/lib/supabase/services/storage';
import { compressImageForUpload } from '@/lib/image-compression';

interface BundleImageMapperProps {
  items: any[];
  onItemsUpdate: (updatedItems: { [key: string]: string | null }) => void;
  uploadFolder?: string;
}

export default function BundleImageMapper({ items, onItemsUpdate, uploadFolder = 'bundles' }: BundleImageMapperProps) {
  const [uploadedImageUrls, setUploadedImageUrls] = useState<string[]>([]);
  const [folderImageUrls, setFolderImageUrls] = useState<string[]>([]);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [mappings, setMappings] = useState<{ [key: string]: string | null }>(
    items.reduce((acc, item) => ({ ...acc, [item.id]: item.image_url || null }), {})
  );
  const [isUploading, setIsUploading] = useState(false);

  const uniqueImages = useMemo(() => {
    const mappedImages = Object.values(mappings).filter(Boolean) as string[];
    return Array.from(new Set([...mappedImages, ...folderImageUrls, ...uploadedImageUrls]));
  }, [mappings, folderImageUrls, uploadedImageUrls]);

  useEffect(() => {
    let isMounted = true;

    const loadFolderImages = async () => {
      try {
        const urls = await listPublicUrlsInFolder(uploadFolder);
        if (isMounted) {
          setFolderImageUrls(urls);
        }
      } catch (err) {
        console.error('Failed to load bundle images:', err);
      }
    };

    loadFolderImages();

    return () => {
      isMounted = false;
    };
  }, [uploadFolder]);

  useEffect(() => {
    if (!selectedImageUrl && uniqueImages.length > 0) {
      setSelectedImageUrl(uniqueImages[0]);
      return;
    }

    if (selectedImageUrl && !uniqueImages.includes(selectedImageUrl)) {
      setSelectedImageUrl(uniqueImages[0] || null);
    }
  }, [selectedImageUrl, uniqueImages]);

  const handleToggleItem = (itemId: string) => {
    if (!selectedImageUrl) return;

    const newMappings = { ...mappings };
    if (newMappings[itemId] === selectedImageUrl) {
      newMappings[itemId] = null;
    } else {
      newMappings[itemId] = selectedImageUrl;
    }
    setMappings(newMappings);
    onItemsUpdate(newMappings);
  };

  const handleConnectAll = () => {
    if (!selectedImageUrl) return;

    const newMappings = items.reduce(
      (acc, item) => ({ ...acc, [item.id]: selectedImageUrl }),
      {} as { [key: string]: string | null }
    );

    setMappings(newMappings);
    onItemsUpdate(newMappings);
  };

  const handleDisconnectAll = () => {
    if (!selectedImageUrl) return;

    const newMappings = { ...mappings };
    Object.keys(newMappings).forEach(itemId => {
      if (newMappings[itemId] === selectedImageUrl) {
        newMappings[itemId] = null;
      }
    });

    setMappings(newMappings);
    onItemsUpdate(newMappings);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);

    try {
      const compressedFile = await compressImageForUpload(file);
      const formData = new FormData();
      formData.append('file', compressedFile);

      const url = await uploadThumbnail(formData, uploadFolder);
      setSelectedImageUrl(url);
      setUploadedImageUrls(prev => Array.from(new Set([...prev, url])));
    } catch (err: any) {
      alert(err.message || '이미지 업로드에 실패했습니다.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteImage = async (url: string) => {
    if (!confirm('정말 이 이미지를 삭제하시겠습니까? 스토리지에서도 삭제되며 이 이미지를 사용하는 모든 문장의 연결이 해제됩니다.')) return;

    try {
      await deleteFileFromPublicUrl(url);
      
      const newMappings = { ...mappings };
      Object.keys(newMappings).forEach(id => {
        if (newMappings[id] === url) newMappings[id] = null;
      });
      
      setMappings(newMappings);
      onItemsUpdate(newMappings);
      setUploadedImageUrls(prev => prev.filter(uploadedUrl => uploadedUrl !== url));
      setFolderImageUrls(prev => prev.filter(folderUrl => folderUrl !== url));
      
      if (selectedImageUrl === url) {
        setSelectedImageUrl(null);
      }
    } catch (err) {
      alert('이미지 삭제 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow rounded-lg border border-editorial-border dark:border-editorial-darkBorder p-4 sm:p-6 md:p-8 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-editorial-primary dark:text-editorial-darkPrimary" />
          이미지-아이템 매핑 도구
        </h3>
        <p className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">이미지를 선택하고 오른쪽 번호를 클릭하여 연결하세요.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Left: Unique Images Grid */}
        <div className="lg:w-1/2 space-y-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">사용된 이미지 목록 ({uniqueImages.length})</span>
            <label className="cursor-pointer group flex items-center gap-1.5 text-editorial-primary dark:text-editorial-darkPrimary hover:text-editorial-primaryHover dark:hover:opacity-80 transition-colors">
              <Plus className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider">이미지 추가</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {uniqueImages.map((url, i) => (
              <div 
                key={url}
                onClick={() => setSelectedImageUrl(url)}
                className={`group relative aspect-video rounded-lg border-2 overflow-hidden cursor-pointer transition-all ${selectedImageUrl === url ? 'border-editorial-primary dark:border-editorial-darkPrimary ring-2 ring-editorial-secondaryBg dark:ring-editorial-darkSecondaryBg/60 shadow-md' : 'border-editorial-surface dark:border-editorial-darkBorder hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50'}`}
              >
                <Image src={url} alt={`Bundle image ${i}`} fill className="object-cover" sizes="(max-width: 640px) 50vw, 180px" />
                <div className="absolute top-2 right-2 z-20 flex gap-1">
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDeleteImage(url); }}
                    aria-label="이미지 삭제"
                    className="p-1.5 bg-editorial-ink/70 hover:bg-red-500 text-white rounded-md backdrop-blur-sm transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {selectedImageUrl === url && (
                  <div className="pointer-events-none absolute inset-0 z-10 bg-editorial-primary/10 flex items-center justify-center">
                    <div className="bg-editorial-primary text-white p-1 rounded-full">
                      <Check className="w-4 h-4" />
                    </div>
                  </div>
                )}
                {/* Count badge */}
                <div className="absolute bottom-2 left-2 z-20 px-2 py-0.5 bg-editorial-ink/65 backdrop-blur-sm rounded font-mono text-[10px] text-white font-semibold">
                  {Object.values(mappings).filter(m => m === url).length}개 연결
                </div>
              </div>
            ))}
            
            {isUploading && (
              <div className="aspect-video rounded-lg border-2 border-dashed border-editorial-primary/40 bg-editorial-secondaryBg/40 dark:bg-editorial-darkSecondaryBg/30 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-editorial-primary dark:text-editorial-darkPrimary animate-spin" />
              </div>
            )}

            {uniqueImages.length === 0 && !isUploading && (
              <div className="col-span-full py-12 flex flex-col items-center justify-center border-2 border-dashed border-editorial-border dark:border-editorial-darkBorder rounded-lg text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted/60">
                <ImageIcon className="w-10 h-10 mb-2 opacity-30" />
                <span className="text-xs font-medium">등록된 이미지가 없습니다.</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Item Numbers Grid */}
        <div className="lg:w-1/2 space-y-4">
          <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">문장 연결 ({items.length})</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={!selectedImageUrl || items.length === 0}
                onClick={handleConnectAll}
                className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-editorial-primary text-white hover:bg-editorial-primaryHover disabled:bg-editorial-surfaceHigh dark:disabled:bg-editorial-darkSurfaceHigh disabled:text-editorial-inkMuted/60 disabled:cursor-not-allowed transition-colors"
              >
                전체 연결
              </button>
              <button
                disabled={!selectedImageUrl || Object.values(mappings).every(url => url !== selectedImageUrl)}
                onClick={handleDisconnectAll}
                className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:bg-editorial-surfaceHigh dark:hover:bg-editorial-darkSurface disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                전체 해제
              </button>
              <div className="flex items-center gap-3 text-[10px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <div className="flex items-center gap-1"><div className="w-2 h-2 bg-editorial-primary dark:bg-editorial-darkPrimary rounded-full" /> 선택됨</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 bg-editorial-border dark:bg-editorial-darkBorder rounded-full" /> 타 이미지</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 border border-editorial-border dark:border-editorial-darkBorder rounded-full" /> 미연결</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-6 gap-2">
            {items.map((item, idx) => {
              const currentUrl = mappings[item.id];
              const isSelected = selectedImageUrl && currentUrl === selectedImageUrl;
              const hasOther = currentUrl && currentUrl !== selectedImageUrl;
              
              return (
                <button
                  key={item.id}
                  disabled={!selectedImageUrl}
                  onClick={() => handleToggleItem(item.id)}
                  title={item.sentences?.sentence || item.words?.word}
                  className={`
                    aspect-square rounded-lg font-mono text-xs font-semibold transition-all flex items-center justify-center border
                    ${isSelected 
                      ? 'bg-editorial-primary border-editorial-primary text-white shadow-sm scale-105 z-10' 
                      : hasOther
                      ? 'bg-editorial-surfaceHigh dark:bg-editorial-darkSurfaceHigh border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70'
                      : 'bg-editorial-surface dark:bg-editorial-darkSurface border-editorial-border dark:border-editorial-darkBorder text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:border-editorial-primary/60 hover:text-editorial-primary dark:hover:border-editorial-darkPrimary/60 dark:hover:text-editorial-darkPrimary'
                    }
                    ${!selectedImageUrl ? 'opacity-50 cursor-not-allowed' : ''}
                  `}
                >
                  {(idx + 1).toString().padStart(2, '0')}
                </button>
              );
            })}
          </div>
          
          {!selectedImageUrl && (
            <p className="text-center py-8 text-xs text-amber-700 dark:text-amber-300 font-medium bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800/60">
              이미지를 먼저 선택하거나 추가하세요.
            </p>
          )}

          {selectedImageUrl && (
            <div className="p-4 bg-editorial-secondaryBg/40 dark:bg-editorial-darkSecondaryBg/30 rounded-lg border border-editorial-primary/25 dark:border-editorial-darkPrimary/25 space-y-2">
              <span className="font-mono text-[10px] font-semibold text-editorial-primary dark:text-editorial-darkPrimary uppercase tracking-widest block mb-1">선택된 이미지 정보</span>
              <div className="flex items-center gap-3">
                <Image
                  src={selectedImageUrl}
                  alt="Selected bundle image"
                  width={48}
                  height={32}
                  className="h-8 w-12 rounded border border-editorial-border dark:border-editorial-darkBorder object-cover"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] text-editorial-inkMuted dark:text-editorial-darkInkMuted truncate font-mono">{selectedImageUrl}</p>
                </div>
                <button onClick={() => setSelectedImageUrl(null)} className="p-1 text-editorial-inkMuted hover:text-editorial-ink dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

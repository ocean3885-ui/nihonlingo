'use client';

import { useCallback, useEffect, useState } from 'react';

const FURIGANA_STORAGE_KEY = 'nl_show_furigana';
const ROMAJI_STORAGE_KEY = 'nl_show_romaji';
const DISPLAY_CHANGE_EVENT = 'nihonlingo:japanese-display-change';

type JapaneseDisplayState = {
  showFurigana: boolean;
  showRomaji: boolean;
};

const DEFAULT_STATE: JapaneseDisplayState = {
  showFurigana: true,
  showRomaji: false,
};

function readStoredBoolean(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const value = window.localStorage.getItem(key);
    if (value === 'true') return true;
    if (value === 'false') return false;
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }
  return fallback;
}

function readState(): JapaneseDisplayState {
  return {
    showFurigana: readStoredBoolean(FURIGANA_STORAGE_KEY, DEFAULT_STATE.showFurigana),
    showRomaji: readStoredBoolean(ROMAJI_STORAGE_KEY, DEFAULT_STATE.showRomaji),
  };
}

function writeAndBroadcast(next: JapaneseDisplayState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FURIGANA_STORAGE_KEY, String(next.showFurigana));
    window.localStorage.setItem(ROMAJI_STORAGE_KEY, String(next.showRomaji));
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }
  window.dispatchEvent(new CustomEvent<JapaneseDisplayState>(DISPLAY_CHANGE_EVENT, { detail: next }));
}

export function useJapaneseDisplay() {
  const [state, setState] = useState<JapaneseDisplayState>(DEFAULT_STATE);

  useEffect(() => {
    setState(readState());

    function handleChange(event: Event) {
      const customEvent = event as CustomEvent<JapaneseDisplayState>;
      if (customEvent.detail) {
        setState(customEvent.detail);
      } else {
        setState(readState());
      }
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === FURIGANA_STORAGE_KEY || event.key === ROMAJI_STORAGE_KEY) {
        setState(readState());
      }
    }

    window.addEventListener(DISPLAY_CHANGE_EVENT, handleChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(DISPLAY_CHANGE_EVENT, handleChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setShowFurigana = useCallback((value: boolean) => {
    const next = { ...readState(), showFurigana: value };
    setState(next);
    writeAndBroadcast(next);
  }, []);

  const setShowRomaji = useCallback((value: boolean) => {
    const next = { ...readState(), showRomaji: value };
    setState(next);
    writeAndBroadcast(next);
  }, []);

  const toggleFurigana = useCallback(() => {
    const current = readState();
    const next = { ...current, showFurigana: !current.showFurigana };
    setState(next);
    writeAndBroadcast(next);
  }, []);

  const toggleRomaji = useCallback(() => {
    const current = readState();
    const next = { ...current, showRomaji: !current.showRomaji };
    setState(next);
    writeAndBroadcast(next);
  }, []);

  return {
    showFurigana: state.showFurigana,
    showRomaji: state.showRomaji,
    setShowFurigana,
    setShowRomaji,
    toggleFurigana,
    toggleRomaji,
  };
}

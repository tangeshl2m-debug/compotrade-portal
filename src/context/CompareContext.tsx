import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'compotrade_compare_v1';
export const MAX_COMPARE_ITEMS = 4;

interface CompareContextValue {
  slugs: string[];
  isCompared: (slug: string) => boolean;
  toggleCompare: (slug: string) => 'added' | 'removed' | 'limit';
  setCompareList: (nextSlugs: string[]) => void;
  removeCompare: (slug: string) => void;
  clearCompare: () => void;
}

const CompareContext = createContext<CompareContextValue | undefined>(undefined);

function loadInitialSlugs(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_COMPARE_ITEMS) : [];
  } catch {
    return [];
  }
}

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>(loadInitialSlugs);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs));
    } catch {
      // ignore storage errors
    }
  }, [slugs]);

  const isCompared = useCallback((slug: string) => slugs.includes(slug), [slugs]);

  const toggleCompare = useCallback(
    (slug: string): 'added' | 'removed' | 'limit' => {
      if (slugs.includes(slug)) {
        setSlugs((prev) => prev.filter((s) => s !== slug));
        return 'removed';
      }
      if (slugs.length >= MAX_COMPARE_ITEMS) {
        return 'limit';
      }
      setSlugs((prev) => [...prev, slug]);
      return 'added';
    },
    [slugs]
  );

  const setCompareList = useCallback((nextSlugs: string[]) => {
    setSlugs(Array.from(new Set(nextSlugs)).slice(0, MAX_COMPARE_ITEMS));
  }, []);

  const removeCompare = useCallback((slug: string) => {
    setSlugs((prev) => prev.filter((s) => s !== slug));
  }, []);

  const clearCompare = useCallback(() => {
    setSlugs([]);
  }, []);

  return (
    <CompareContext.Provider
      value={{ slugs, isCompared, toggleCompare, setCompareList, removeCompare, clearCompare }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider');
  return ctx;
}

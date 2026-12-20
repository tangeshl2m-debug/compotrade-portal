import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { NewsItem, Product, Vendor } from '../types/catalog';
import type { CompanyConfig } from '../data/company';
import { COMPANY as DEFAULT_COMPANY } from '../data/company';
import { PRODUCTS as DEFAULT_PRODUCTS } from '../data/products';
import { NEWS_ITEMS as DEFAULT_NEWS } from '../data/news';
import { VENDORS as DEFAULT_VENDORS } from '../data/vendors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const LOCAL_CMS_KEY = 'compotrade_cms_v1';

export interface SiteContentSnapshot {
  version: number;
  updatedAt: string;
  products: Product[];
  news: NewsItem[];
  vendors: Vendor[];
  company: CompanyConfig;
}

type StorageMode = 'cloud' | 'server' | 'static';
export type SyncStatus = 'idle' | 'saving' | 'saved' | 'error';

interface ContentContextValue {
  products: Product[];
  news: NewsItem[];
  vendors: Vendor[];
  company: CompanyConfig;
  mode: StorageMode;
  syncStatus: SyncStatus;
  syncError: string | null;
  hasLocalChanges: boolean;
  lastUpdatedAt: string | null;
  getProductBySlug: (slug: string) => Product | undefined;
  getFeaturedProducts: () => Product[];
  upsertProduct: (product: Product) => void;
  deleteProduct: (slug: string) => void;
  bulkUpsertProducts: (nextItems: Product[]) => number;
  upsertNews: (item: NewsItem) => void;
  deleteNews: (id: string) => void;
  upsertVendor: (vendor: Vendor) => void;
  deleteVendor: (slug: string) => void;
  updateCompany: (nextCompany: CompanyConfig) => void;
  buildSnapshot: () => SiteContentSnapshot;
  importSnapshotJson: (rawJson: string) => { ok: boolean; message: string };
  resetLocalOverrides: () => void;
  saveToCloud: (nextOverride?: {
    products: Product[];
    news: NewsItem[];
    vendors: Vendor[];
    company: CompanyConfig;
  }) => Promise<{ ok: boolean; message: string }>;
  saveToServer: (csrfToken: string) => Promise<{ ok: boolean; message: string }>;
}

const ContentContext = createContext<ContentContextValue | undefined>(undefined);

function sortNewsNewestFirst(list: NewsItem[]): NewsItem[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date));
}

function sortVendorsAlpha(list: Vendor[]): Vendor[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

function isValidSnapshot(data: unknown): data is Partial<SiteContentSnapshot> {
  return typeof data === 'object' && data !== null;
}

function loadLocalOverride(): Partial<SiteContentSnapshot> | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_CMS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function ContentProvider({ children }: { children: React.ReactNode }) {
  const initialLocal = loadLocalOverride();
  const [products, setProducts] = useState<Product[]>(
    Array.isArray(initialLocal?.products) && initialLocal.products.length > 0
      ? initialLocal.products
      : DEFAULT_PRODUCTS
  );
  const [news, setNews] = useState<NewsItem[]>(
    Array.isArray(initialLocal?.news)
      ? sortNewsNewestFirst(initialLocal.news)
      : sortNewsNewestFirst(DEFAULT_NEWS)
  );
  const [vendors, setVendors] = useState<Vendor[]>(
    Array.isArray(initialLocal?.vendors) && initialLocal.vendors.length > 0
      ? sortVendorsAlpha(initialLocal.vendors)
      : sortVendorsAlpha(DEFAULT_VENDORS)
  );
  const [company, setCompany] = useState<CompanyConfig>(
    initialLocal?.company ? { ...DEFAULT_COMPANY, ...initialLocal.company } : DEFAULT_COMPANY
  );
  const [mode, setMode] = useState<StorageMode>(isSupabaseConfigured ? 'cloud' : 'static');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hasLocalChanges, setHasLocalChanges] = useState<boolean>(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(
    initialLocal?.updatedAt ?? null
  );

  // Hydrate live content from Supabase Postgres (cross-device source of truth)
  useEffect(() => {
    let active = true;
    if (isSupabaseConfigured) {
      supabase
        .from('site_content')
        .select('products, news, vendors, company, updated_at')
        .eq('id', 'main')
        .maybeSingle()
        .then(({ data, error }) => {
          if (!active) return;
          if (!error && data) {
            setMode('cloud');
            if (Array.isArray(data.products) && data.products.length > 0) {
              setProducts(data.products as Product[]);
            }
            if (Array.isArray(data.news)) {
              setNews(sortNewsNewestFirst(data.news as NewsItem[]));
            }
            if (Array.isArray(data.vendors) && data.vendors.length > 0) {
              setVendors(sortVendorsAlpha(data.vendors as Vendor[]));
            }
            if (data.company && typeof data.company === 'object' && Object.keys(data.company).length > 0) {
              setCompany({ ...DEFAULT_COMPANY, ...(data.company as CompanyConfig) });
            }
            if (data.updated_at) setLastUpdatedAt(String(data.updated_at));
            setHasLocalChanges(false);
          } else if (!error && !data) {
            // Row not initialized yet — keep bundled defaults ready for first admin save
            setMode('cloud');
          }
        });
      return () => {
        active = false;
      };
    }

    // Fallback: optional PHP content endpoint
    const apiBase = import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL.replace(/\/$/, '');
    fetch(`${apiBase}/api/content.php`, { credentials: 'same-origin' })
      .then(async (res) => {
        if (!active) return;
        const ct = res.headers.get('content-type') ?? '';
        if (!res.ok || !ct.includes('application/json')) return;
        const data = (await res.json()) as Partial<SiteContentSnapshot>;
        if (!isValidSnapshot(data)) return;
        setMode('server');
        if (Array.isArray(data.products)) setProducts(data.products);
        if (Array.isArray(data.news)) setNews(sortNewsNewestFirst(data.news));
        if (Array.isArray(data.vendors)) setVendors(sortVendorsAlpha(data.vendors));
        if (data.company) setCompany({ ...DEFAULT_COMPANY, ...data.company });
        if (data.updatedAt) setLastUpdatedAt(data.updatedAt);
        setHasLocalChanges(false);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const saveToCloud = useCallback(
    async (nextOverride?: {
      products: Product[];
      news: NewsItem[];
      vendors: Vendor[];
      company: CompanyConfig;
    }): Promise<{ ok: boolean; message: string }> => {
      if (!isSupabaseConfigured) {
        return { ok: false, message: 'Облачная база данных не подключена.' };
      }
      const payload = nextOverride ?? { products, news, vendors, company };
      setSyncStatus('saving');
      setSyncError(null);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const updatedBy = sessionData.session?.user?.email ?? null;
        const updatedAt = new Date().toISOString();
        const { error } = await supabase.from('site_content').upsert(
          {
            id: 'main',
            products: payload.products,
            news: payload.news,
            vendors: payload.vendors,
            company: payload.company,
            updated_at: updatedAt,
            updated_by: updatedBy,
          },
          { onConflict: 'id' }
        );
        if (error) {
          setSyncStatus('error');
          setSyncError(error.message);
          return {
            ok: false,
            message: `Не удалось сохранить в облако: ${error.message}`,
          };
        }
        setLastUpdatedAt(updatedAt);
        setHasLocalChanges(false);
        setSyncStatus('saved');
        return {
          ok: true,
          message: 'Изменения сохранены в облаке и сразу видны всем посетителям с любых устройств.',
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Ошибка соединения с Supabase.';
        setSyncStatus('error');
        setSyncError(msg);
        return { ok: false, message: msg };
      }
    },
    [products, news, vendors, company]
  );

  const persistMutation = useCallback(
    (next: { products: Product[]; news: NewsItem[]; vendors: Vendor[]; company: CompanyConfig }) => {
      const updatedAt = new Date().toISOString();
      setLastUpdatedAt(updatedAt);
      setHasLocalChanges(true);

      // Save local cache for immediate visual responsiveness
      try {
        const snapshot: SiteContentSnapshot = {
          version: 1,
          updatedAt,
          ...next,
        };
        window.localStorage.setItem(LOCAL_CMS_KEY, JSON.stringify(snapshot));
      } catch {
        // ignore storage quota errors
      }

      // Automatically sync to Supabase when authenticated as admin
      if (isSupabaseConfigured) {
        void saveToCloud(next);
      }
    },
    [saveToCloud]
  );

  const upsertProduct = useCallback(
    (product: Product) => {
      setProducts((prev) => {
        const idx = prev.findIndex((p) => p.slug === product.slug);
        const nextProducts =
          idx >= 0 ? prev.map((p, i) => (i === idx ? product : p)) : [product, ...prev];
        persistMutation({ products: nextProducts, news, vendors, company });
        return nextProducts;
      });
    },
    [news, vendors, company, persistMutation]
  );

  const deleteProduct = useCallback(
    (slug: string) => {
      setProducts((prev) => {
        const nextProducts = prev.filter((p) => p.slug !== slug);
        persistMutation({ products: nextProducts, news, vendors, company });
        return nextProducts;
      });
    },
    [news, vendors, company, persistMutation]
  );

  const bulkUpsertProducts = useCallback(
    (incoming: Product[]): number => {
      if (incoming.length === 0) return 0;
      setProducts((prev) => {
        const map = new Map(prev.map((p) => [p.slug, p]));
        for (const item of incoming) {
          map.set(item.slug, item);
        }
        const nextProducts = Array.from(map.values());
        persistMutation({ products: nextProducts, news, vendors, company });
        return nextProducts;
      });
      return incoming.length;
    },
    [news, vendors, company, persistMutation]
  );

  const upsertNews = useCallback(
    (item: NewsItem) => {
      setNews((prev) => {
        const idx = prev.findIndex((n) => n.id === item.id);
        const nextNews = sortNewsNewestFirst(
          idx >= 0 ? prev.map((n, i) => (i === idx ? item : n)) : [item, ...prev]
        );
        persistMutation({ products, news: nextNews, vendors, company });
        return nextNews;
      });
    },
    [products, vendors, company, persistMutation]
  );

  const deleteNews = useCallback(
    (id: string) => {
      setNews((prev) => {
        const nextNews = prev.filter((n) => n.id !== id);
        persistMutation({ products, news: nextNews, vendors, company });
        return nextNews;
      });
    },
    [products, vendors, company, persistMutation]
  );

  const upsertVendor = useCallback(
    (vendor: Vendor) => {
      setVendors((prev) => {
        const idx = prev.findIndex((v) => v.slug === vendor.slug);
        const nextVendors = sortVendorsAlpha(
          idx >= 0 ? prev.map((v, i) => (i === idx ? vendor : v)) : [...prev, vendor]
        );
        persistMutation({ products, news, vendors: nextVendors, company });
        return nextVendors;
      });
    },
    [products, news, company, persistMutation]
  );

  const deleteVendor = useCallback(
    (slug: string) => {
      setVendors((prev) => {
        const nextVendors = prev.filter((v) => v.slug !== slug);
        persistMutation({ products, news, vendors: nextVendors, company });
        return nextVendors;
      });
    },
    [products, news, company, persistMutation]
  );

  const updateCompany = useCallback(
    (nextCompany: CompanyConfig) => {
      setCompany(nextCompany);
      persistMutation({ products, news, vendors, company: nextCompany });
    },
    [products, news, vendors, persistMutation]
  );

  const buildSnapshot = useCallback(
    (): SiteContentSnapshot => ({
      version: 1,
      updatedAt: new Date().toISOString(),
      products,
      news,
      vendors,
      company,
    }),
    [products, news, vendors, company]
  );

  const importSnapshotJson = useCallback(
    (rawJson: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(rawJson) as Partial<SiteContentSnapshot>;
        if (!isValidSnapshot(parsed)) {
          return { ok: false, message: 'Файл не содержит корректного JSON-объекта.' };
        }
        const nextProducts = Array.isArray(parsed.products) ? parsed.products : products;
        const nextNews = Array.isArray(parsed.news) ? sortNewsNewestFirst(parsed.news) : news;
        const nextVendors = Array.isArray(parsed.vendors)
          ? sortVendorsAlpha(parsed.vendors)
          : vendors;
        const nextCompany = parsed.company ? { ...DEFAULT_COMPANY, ...parsed.company } : company;

        setProducts(nextProducts);
        setNews(nextNews);
        setVendors(nextVendors);
        setCompany(nextCompany);
        persistMutation({
          products: nextProducts,
          news: nextNews,
          vendors: nextVendors,
          company: nextCompany,
        });
        return {
          ok: true,
          message: `Импортировано: ${nextProducts.length} товаров, ${nextNews.length} новостей, ${nextVendors.length} брендов.`,
        };
      } catch {
        return { ok: false, message: 'Ошибка разбора JSON. Проверьте структуру файла.' };
      }
    },
    [products, news, vendors, company, persistMutation]
  );

  const resetLocalOverrides = useCallback(() => {
    try {
      window.localStorage.removeItem(LOCAL_CMS_KEY);
    } catch {
      // ignore
    }
    setProducts(DEFAULT_PRODUCTS);
    setNews(sortNewsNewestFirst(DEFAULT_NEWS));
    setVendors(sortVendorsAlpha(DEFAULT_VENDORS));
    setCompany(DEFAULT_COMPANY);
    setHasLocalChanges(false);
    setLastUpdatedAt(null);
    if (isSupabaseConfigured) {
      void saveToCloud({
        products: DEFAULT_PRODUCTS,
        news: sortNewsNewestFirst(DEFAULT_NEWS),
        vendors: sortVendorsAlpha(DEFAULT_VENDORS),
        company: DEFAULT_COMPANY,
      });
    }
  }, [saveToCloud]);

  const saveToServer = useCallback(
    async (csrfToken: string): Promise<{ ok: boolean; message: string }> => {
      if (isSupabaseConfigured) {
        return saveToCloud();
      }
      try {
        const snapshot = buildSnapshot();
        const res = await fetch('/api/admin.php?action=save', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify(snapshot),
        });
        const data = (await res.json()) as { ok?: boolean; message?: string; updatedAt?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, message: data.message ?? `Ошибка сохранения (HTTP ${res.status})` };
        }
        setLastUpdatedAt(data.updatedAt ?? snapshot.updatedAt);
        setHasLocalChanges(false);
        return { ok: true, message: 'Изменения сохранены на сервере и сразу видны всем посетителям.' };
      } catch {
        return { ok: false, message: 'Не удалось связаться с сервером /api/admin.php.' };
      }
    },
    [buildSnapshot, saveToCloud]
  );

  const getProductBySlug = useCallback(
    (slug: string) => products.find((p) => p.slug === slug),
    [products]
  );

  const getFeaturedProducts = useCallback(
    () => products.filter((p) => p.featured),
    [products]
  );

  return (
    <ContentContext.Provider
      value={{
        products,
        news,
        vendors,
        company,
        mode,
        syncStatus,
        syncError,
        hasLocalChanges,
        lastUpdatedAt,
        getProductBySlug,
        getFeaturedProducts,
        upsertProduct,
        deleteProduct,
        bulkUpsertProducts,
        upsertNews,
        deleteNews,
        upsertVendor,
        deleteVendor,
        updateCompany,
        buildSnapshot,
        importSnapshotJson,
        resetLocalOverrides,
        saveToCloud,
        saveToServer,
      }}
    >
      {children}
    </ContentContext.Provider>
  );
}

export function useContent() {
  const ctx = useContext(ContentContext);
  if (!ctx) throw new Error('useContent must be used inside ContentProvider');
  return ctx;
}

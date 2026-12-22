import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Product, RfqItem } from '../types/catalog';

const STORAGE_KEY = 'compotrade_rfq_v1';
const HISTORY_KEY = 'compotrade_rfq_history_v1';
const MAX_HISTORY = 5;

export interface RfqHistoryEntry {
  id: string;
  requestId: string;
  dateIso: string;
  displayDate: string;
  items: RfqItem[];
  allowAnalogs: boolean;
}

interface RfqContextValue {
  items: RfqItem[];
  history: RfqHistoryEntry[];
  allowAnalogs: boolean;
  totalCount: number;
  totalUnits: number;
  isDrawerOpen: boolean;
  toastMessage: string | null;
  openDrawer: () => void;
  closeDrawer: () => void;
  setAllowAnalogs: (value: boolean) => void;
  addProduct: (product: Product, quantity?: number) => void;
  addCustomPart: (partNumber: string, quantity?: number, vendorName?: string, title?: string) => void;
  addBulkItems: (
    rows: Array<{
      partNumber: string;
      quantity: number;
      vendorName?: string;
      title?: string;
      productSlug?: string;
      isCustom?: boolean;
    }>
  ) => void;
  updateQuantity: (id: string, quantity: number) => void;
  updateClientPartNumber: (id: string, clientPartNumber: string) => void;
  removeItem: (id: string) => void;
  clearItems: () => void;
  recordSubmittedRequest: (requestId: string) => void;
  restoreFromHistory: (historyId: string) => void;
  clearHistory: () => void;
  exportCsv: () => void;
  copySummaryText: () => Promise<boolean>;
  showToast: (msg: string) => void;
}

const RfqContext = createContext<RfqContextValue | undefined>(undefined);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return (Array.isArray(parsed) ? parsed : fallback) as T;
  } catch {
    return fallback;
  }
}

export function RfqProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<RfqItem[]>(() => loadJson<RfqItem[]>(STORAGE_KEY, []));
  const [history, setHistory] = useState<RfqHistoryEntry[]>(() =>
    loadJson<RfqHistoryEntry[]>(HISTORY_KEY, [])
  );
  const [allowAnalogs, setAllowAnalogs] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const addProduct = useCallback(
    (product: Product, quantity = 1) => {
      const safeQty = Math.max(1, Math.floor(quantity));
      setItems((prev) => {
        const existing = prev.find((i) => i.id === product.slug);
        if (existing) {
          return prev.map((i) =>
            i.id === product.slug ? { ...i, quantity: i.quantity + safeQty } : i
          );
        }
        return [
          ...prev,
          {
            id: product.slug,
            partNumber: product.partNumber,
            title: product.title,
            vendorName: product.vendorName,
            quantity: safeQty,
            moq: product.moq,
            productSlug: product.slug,
          },
        ];
      });
      showToast(`Добавлено в запрос КП: ${product.partNumber}`);
    },
    [showToast]
  );

  const addCustomPart = useCallback(
    (partNumber: string, quantity = 1, vendorName = 'Под заказ', title = 'Позиция по запросу') => {
      const cleanPart = partNumber.trim();
      if (!cleanPart) return;
      const safeQty = Math.max(1, Math.floor(quantity));
      const id = `custom:${cleanPart.toLowerCase()}`;
      setItems((prev) => {
        const existing = prev.find((i) => i.id === id);
        if (existing) {
          return prev.map((i) =>
            i.id === id ? { ...i, quantity: i.quantity + safeQty } : i
          );
        }
        return [
          ...prev,
          {
            id,
            partNumber: cleanPart,
            title,
            vendorName,
            quantity: safeQty,
            isCustom: true,
          },
        ];
      });
      showToast(`Добавлена позиция под заказ: ${cleanPart}`);
    },
    [showToast]
  );

  const addBulkItems = useCallback(
    (
      rows: Array<{
        partNumber: string;
        quantity: number;
        vendorName?: string;
        title?: string;
        productSlug?: string;
        isCustom?: boolean;
      }>
    ) => {
      if (rows.length === 0) return;
      setItems((prev) => {
        const next = [...prev];
        for (const row of rows) {
          const cleanPart = row.partNumber.trim();
          if (!cleanPart) continue;
          const id = row.productSlug ?? `custom:${cleanPart.toLowerCase()}`;
          const qty = Math.max(1, Math.floor(row.quantity || 1));
          const idx = next.findIndex((i) => i.id === id);
          if (idx >= 0) {
            next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
          } else {
            next.push({
              id,
              partNumber: cleanPart,
              title: row.title ?? 'Позиция из списка заказа',
              vendorName: row.vendorName ?? 'Не указан',
              quantity: qty,
              productSlug: row.productSlug,
              isCustom: row.isCustom ?? !row.productSlug,
            });
          }
        }
        return next;
      });
      showToast(`Добавлено позиций из списка: ${rows.length}`);
    },
    [showToast]
  );

  const updateQuantity = useCallback((id: string, quantity: number) => {
    const safeQty = Math.max(1, Math.floor(quantity || 1));
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: safeQty } : i)));
  }, []);

  const updateClientPartNumber = useCallback((id: string, clientPartNumber: string) => {
    setItems((prev) =>
      prev.map((i) =>
        i.id === id
          ? { ...i, clientPartNumber: clientPartNumber.slice(0, 64) }
          : i
      )
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearItems = useCallback(() => {
    setItems([]);
    setAllowAnalogs(false);
  }, []);

  const recordSubmittedRequest = useCallback(
    (requestId: string) => {
      if (items.length === 0) return;
      const now = new Date();
      const entry: RfqHistoryEntry = {
        id: `hist-${now.getTime()}`,
        requestId,
        dateIso: now.toISOString(),
        displayDate: now.toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        items: items.map((i) => ({ ...i })),
        allowAnalogs,
      };
      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY));
    },
    [items, allowAnalogs]
  );

  const restoreFromHistory = useCallback(
    (historyId: string) => {
      const found = history.find((h) => h.id === historyId);
      if (!found) return;
      setItems(found.items.map((i) => ({ ...i })));
      setAllowAnalogs(found.allowAnalogs);
      showToast(`Загружен повтор запроса ${found.requestId}`);
    },
    [history, showToast]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const exportCsv = useCallback(() => {
    if (items.length === 0) return;
    const header = 'Артикул;Код клиента (1С);Производитель;Наименование;Количество';
    const lines = items.map((i) =>
      [i.partNumber, i.clientPartNumber ?? '', i.vendorName, i.title, i.quantity]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(';')
    );
    const bom = '\uFEFF';
    const blob = new Blob([bom + [header, ...lines].join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `compotrade-rfq-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Файл CSV со списком запроса скачан');
  }, [items, showToast]);

  const copySummaryText = useCallback(async (): Promise<boolean> => {
    const text = items
      .map((i, idx) => {
        const clientSku = i.clientPartNumber?.trim() ? ` [код клиента: ${i.clientPartNumber.trim()}]` : '';
        return `${idx + 1}. ${i.partNumber}${clientSku} (${i.vendorName}) — ${i.quantity} шт.`;
      })
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('Список позиций скопирован в буфер обмена');
      return true;
    } catch {
      return false;
    }
  }, [items, showToast]);

  const totalCount = items.length;
  const totalUnits = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <RfqContext.Provider
      value={{
        items,
        history,
        allowAnalogs,
        totalCount,
        totalUnits,
        isDrawerOpen,
        toastMessage,
        openDrawer: () => setIsDrawerOpen(true),
        closeDrawer: () => setIsDrawerOpen(false),
        setAllowAnalogs,
        addProduct,
        addCustomPart,
        addBulkItems,
        updateQuantity,
        updateClientPartNumber,
        removeItem,
        clearItems,
        recordSubmittedRequest,
        restoreFromHistory,
        clearHistory,
        exportCsv,
        copySummaryText,
        showToast,
      }}
    >
      {children}
    </RfqContext.Provider>
  );
}

export function useRfq() {
  const ctx = useContext(RfqContext);
  if (!ctx) throw new Error('useRfq must be used inside RfqProvider');
  return ctx;
}

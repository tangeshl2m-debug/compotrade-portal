import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { OrderRequest, OrderStatus } from '../types/catalog';

const ORDERS_STORAGE_KEY = 'compotrade_orders_v1';

interface OrdersContextValue {
  orders: OrderRequest[];
  newOrdersCount: number;
  isLoadingServer: boolean;
  recordLocalOrder: (order: OrderRequest) => void;
  loadServerOrders: () => Promise<void>;
  updateOrder: (
    id: string,
    patch: { status?: OrderStatus; managerNote?: string },
    mode: 'server' | 'demo',
    csrfToken: string
  ) => Promise<{ ok: boolean; message?: string }>;
  deleteOrder: (
    id: string,
    mode: 'server' | 'demo',
    csrfToken: string
  ) => Promise<{ ok: boolean; message?: string }>;
  exportOrdersCsv: () => void;
}

const OrdersContext = createContext<OrdersContextValue | undefined>(undefined);

function loadLocalOrders(): OrderRequest[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function OrdersProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = useState<OrderRequest[]>(loadLocalOrders);
  const [isLoadingServer, setIsLoadingServer] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore storage quota errors
    }
  }, [orders]);

  const recordLocalOrder = useCallback((order: OrderRequest) => {
    setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
  }, []);

  const loadServerOrders = useCallback(async () => {
    setIsLoadingServer(true);
    try {
      const res = await fetch('/api/admin.php?action=orders', { credentials: 'same-origin' });
      const ct = res.headers.get('content-type') ?? '';
      if (!res.ok || !ct.includes('application/json')) return;
      const data = (await res.json()) as { ok?: boolean; orders?: OrderRequest[] };
      if (data.ok && Array.isArray(data.orders)) {
        setOrders(data.orders);
      }
    } catch {
      // stay on local preview state
    } finally {
      setIsLoadingServer(false);
    }
  }, []);

  const updateOrder = useCallback(
    async (
      id: string,
      patch: { status?: OrderStatus; managerNote?: string },
      mode: 'server' | 'demo',
      csrfToken: string
    ): Promise<{ ok: boolean; message?: string }> => {
      if (mode === 'server') {
        try {
          const res = await fetch('/api/admin.php?action=order_update', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRF-Token': csrfToken,
            },
            body: JSON.stringify({ id, ...patch }),
          });
          const data = (await res.json()) as { ok?: boolean; message?: string };
          if (!res.ok || !data.ok) {
            return { ok: false, message: data.message ?? 'Не удалось обновить заявку.' };
          }
        } catch {
          return { ok: false, message: 'Ошибка связи с сервером.' };
        }
      }

      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
      return { ok: true };
    },
    []
  );

  const deleteOrder = useCallback(
    async (
      id: string,
      mode: 'server' | 'demo',
      csrfToken: string
    ): Promise<{ ok: boolean; message?: string }> => {
      if (mode === 'server') {
        try {
          const res = await fetch('/api/admin.php?action=order_delete', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRF-Token': csrfToken,
            },
            body: JSON.stringify({ id }),
          });
          const data = (await res.json()) as { ok?: boolean; message?: string };
          if (!res.ok || !data.ok) {
            return { ok: false, message: data.message ?? 'Не удалось удалить заявку.' };
          }
        } catch {
          return { ok: false, message: 'Ошибка связи с сервером.' };
        }
      }

      setOrders((prev) => prev.filter((o) => o.id !== id));
      return { ok: true };
    },
    []
  );

  const exportOrdersCsv = useCallback(() => {
    if (orders.length === 0) return;
    const header =
      'Номер;Дата;Тип;Статус;Организация;ИНН;Контакт;Телефон;Email;Аналоги;Позиции;Комментарий;Заметка менеджера';
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const lines = orders.map((o) => {
      const itemSummary = o.items
        .map((i) => `${i.partNumber} (${i.vendorName}) x ${i.quantity}`)
        .join(' | ');
      return [
        o.id,
        new Date(o.createdAt).toLocaleString('ru-RU'),
        o.type === 'rfq' ? 'Запрос КП' : 'Обратная связь',
        o.status,
        o.organization,
        o.inn ?? '',
        o.contact,
        o.phone,
        o.email ?? '',
        o.allowAnalogs ? 'Да' : 'Нет',
        itemSummary,
        o.comment ?? '',
        o.managerNote ?? '',
      ]
        .map(esc)
        .join(';');
    });
    const blob = new Blob(['\uFEFF' + [header, ...lines].join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `compotrade-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [orders]);

  const newOrdersCount = orders.filter((o) => o.status === 'new').length;

  return (
    <OrdersContext.Provider
      value={{
        orders,
        newOrdersCount,
        isLoadingServer,
        recordLocalOrder,
        loadServerOrders,
        updateOrder,
        deleteOrder,
        exportOrdersCsv,
      }}
    >
      {children}
    </OrdersContext.Provider>
  );
}

export function useOrders() {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error('useOrders must be used inside OrdersProvider');
  return ctx;
}

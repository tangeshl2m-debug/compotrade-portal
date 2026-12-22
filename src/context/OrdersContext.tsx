import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { OrderRequest, OrderStatus, RfqItem } from '../types/catalog';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const ORDERS_STORAGE_KEY = 'compotrade_orders_v1';

interface OrdersContextValue {
  orders: OrderRequest[];
  newOrdersCount: number;
  isLoadingServer: boolean;
  recordLocalOrder: (order: OrderRequest) => void;
  submitPublicOrder: (order: OrderRequest) => Promise<{ ok: boolean; message?: string }>;
  loadServerOrders: () => Promise<void>;
  updateOrder: (
    id: string,
    patch: { status?: OrderStatus; managerNote?: string },
    mode: 'server' | 'demo' | 'cloud',
    csrfToken: string
  ) => Promise<{ ok: boolean; message?: string }>;
  deleteOrder: (
    id: string,
    mode: 'server' | 'demo' | 'cloud',
    csrfToken: string
  ) => Promise<{ ok: boolean; message?: string }>;
  exportOrdersCsv: () => void;
}

const OrdersContext = createContext<OrdersContextValue | undefined>(undefined);

interface DbOrderRow {
  id: string;
  type: 'rfq' | 'contact';
  status: OrderStatus;
  organization: string;
  inn: string | null;
  contact: string;
  phone: string;
  email: string | null;
  comment: string | null;
  allow_analogs: boolean;
  items: RfqItem[];
  manager_note: string;
  created_at: string;
}

function mapDbOrder(row: DbOrderRow): OrderRequest {
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    organization: row.organization,
    inn: row.inn ?? undefined,
    contact: row.contact,
    phone: row.phone,
    email: row.email ?? undefined,
    comment: row.comment ?? undefined,
    allowAnalogs: Boolean(row.allow_analogs),
    items: Array.isArray(row.items) ? row.items : [],
    managerNote: row.manager_note ?? '',
    createdAt: row.created_at,
  };
}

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

  const submitPublicOrder = useCallback(
    async (order: OrderRequest): Promise<{ ok: boolean; message?: string }> => {
      if (!isSupabaseConfigured) {
        recordLocalOrder(order);
        return { ok: true };
      }
      try {
        const { error } = await supabase.from('orders').insert({
          id: order.id,
          type: order.type,
          status: 'new',
          organization: order.organization,
          inn: order.inn ?? null,
          contact: order.contact,
          phone: order.phone,
          email: order.email ?? null,
          comment: order.comment ?? null,
          allow_analogs: order.allowAnalogs,
          items: order.items,
          manager_note: '',
        });
        if (error) {
          return { ok: false, message: error.message };
        }
        recordLocalOrder(order);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Ошибка отправки заявки в облако.',
        };
      }
    },
    [recordLocalOrder]
  );

  const loadServerOrders = useCallback(async () => {
    setIsLoadingServer(true);
    try {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(500);
        if (!error && Array.isArray(data)) {
          setOrders((data as DbOrderRow[]).map(mapDbOrder));
        }
        return;
      }

      const res = await fetch('/api/admin.php?action=orders', { credentials: 'same-origin' });
      const ct = res.headers.get('content-type') ?? '';
      if (!res.ok || !ct.includes('application/json')) return;
      const data = (await res.json()) as { ok?: boolean; orders?: OrderRequest[] };
      if (data.ok && Array.isArray(data.orders)) {
        setOrders(data.orders);
      }
    } catch {
      // keep existing state
    } finally {
      setIsLoadingServer(false);
    }
  }, []);

  const updateOrder = useCallback(
    async (
      id: string,
      patch: { status?: OrderStatus; managerNote?: string },
      mode: 'server' | 'demo' | 'cloud',
      csrfToken: string
    ): Promise<{ ok: boolean; message?: string }> => {
      if (mode === 'cloud' && isSupabaseConfigured) {
        const dbPatch: Record<string, unknown> = {};
        if (patch.status !== undefined) dbPatch.status = patch.status;
        if (patch.managerNote !== undefined) dbPatch.manager_note = patch.managerNote;
        const { error } = await supabase.from('orders').update(dbPatch).eq('id', id);
        if (error) {
          return { ok: false, message: error.message };
        }
        setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
        return { ok: true };
      }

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
      mode: 'server' | 'demo' | 'cloud',
      csrfToken: string
    ): Promise<{ ok: boolean; message?: string }> => {
      if (mode === 'cloud' && isSupabaseConfigured) {
        const { error } = await supabase.from('orders').delete().eq('id', id);
        if (error) {
          return { ok: false, message: error.message };
        }
        setOrders((prev) => prev.filter((o) => o.id !== id));
        return { ok: true };
      }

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
        .map((i) => {
          const clientSku = i.clientPartNumber?.trim() ? ` [1С: ${i.clientPartNumber.trim()}]` : '';
          return `${i.partNumber}${clientSku} (${i.vendorName}) x ${i.quantity}`;
        })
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
        submitPublicOrder,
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

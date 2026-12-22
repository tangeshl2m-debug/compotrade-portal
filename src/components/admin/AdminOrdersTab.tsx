import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Inbox,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { OrderRequest, OrderStatus } from '../../types/catalog';
import { useOrders } from '../../context/OrdersContext';

interface AdminOrdersTabProps {
  mode: 'cloud' | 'server' | 'demo';
  csrfToken: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

const STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  new: {
    label: 'Новая',
    className: 'bg-[#FEF3C7] text-[#92400E] border-amber-200',
  },
  in_progress: {
    label: 'В работе',
    className: 'bg-[#EEF2FB] text-[#102A83] border-[#102A83]/25',
  },
  quoted: {
    label: 'КП отправлено',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  completed: {
    label: 'Завершено',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  cancelled: {
    label: 'Отменено',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

const STATUS_LIST: Array<{ value: 'all' | OrderStatus; label: string }> = [
  { value: 'all', label: 'Все' },
  { value: 'new', label: 'Новые' },
  { value: 'in_progress', label: 'В работе' },
  { value: 'quoted', label: 'КП отправлено' },
  { value: 'completed', label: 'Завершено' },
  { value: 'cancelled', label: 'Отменено' },
];

export function AdminOrdersTab({ mode, csrfToken, onNotify }: AdminOrdersTabProps) {
  const { orders, isLoadingServer, loadServerOrders, updateOrder, deleteOrder, exportOrdersCsv } =
    useOrders();
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'rfq' | 'contact'>('all');
  const [search, setSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (typeFilter !== 'all' && o.type !== typeFilter) return false;
      if (!q) return true;
      const haystack = [
        o.id,
        o.organization,
        o.inn ?? '',
        o.contact,
        o.phone,
        o.email ?? '',
        o.comment ?? '',
        ...o.items.map((i) => `${i.partNumber} ${i.clientPartNumber ?? ''} ${i.vendorName} ${i.title}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, statusFilter, typeFilter, search]);

  const handleStatusChange = async (id: string, nextStatus: OrderStatus) => {
    const res = await updateOrder(id, { status: nextStatus }, mode, csrfToken);
    if (res.ok) {
      onNotify(`Статус заявки ${id}: «${STATUS_META[nextStatus].label}».`);
    } else {
      onNotify(res.message ?? 'Не удалось обновить статус.', true);
    }
  };

  const handleSaveNote = async (order: OrderRequest) => {
    const draft = noteDrafts[order.id] ?? order.managerNote ?? '';
    const res = await updateOrder(order.id, { managerNote: draft.trim() }, mode, csrfToken);
    if (res.ok) {
      onNotify(`Заметка к заявке ${order.id} сохранена.`);
    } else {
      onNotify(res.message ?? 'Не удалось сохранить заметку.', true);
    }
  };

  const handleCopyItems = async (order: OrderRequest) => {
    const text = order.items
      .map((i, idx) => {
        const clientSku = i.clientPartNumber?.trim() ? ` [код клиента: ${i.clientPartNumber.trim()}]` : '';
        return `${idx + 1}. ${i.partNumber}${clientSku} (${i.vendorName}) — ${i.quantity} шт.`;
      })
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Список позиций заявки ${order.id} скопирован.`);
    } catch {
      onNotify('Не удалось скопировать в буфер обмена.', true);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-[#DDE2EC] rounded-md p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative flex items-center flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск по номеру, компании, ИНН, телефону или артикулу"
                className="w-full h-9 pl-9 pr-3 text-sm bg-[#F6F7FA] border border-[#C4CCDC] rounded focus:bg-white focus:border-[#102A83] focus:outline-none"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'rfq' | 'contact')}
              aria-label="Тип заявки"
              className="h-9 px-2.5 text-sm border border-[#C4CCDC] rounded bg-white"
            >
              <option value="all">Все типы</option>
              <option value="rfq">Запросы КП</option>
              <option value="contact">Обратная связь</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            {(mode === 'cloud' || mode === 'server') && (
              <button
                type="button"
                disabled={isLoadingServer}
                onClick={() => void loadServerOrders()}
                className="h-9 px-3 rounded border border-[#C4CCDC] bg-white hover:bg-[#F6F7FA] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingServer ? 'animate-spin' : ''}`} />
                Обновить
              </button>
            )}
            <button
              type="button"
              disabled={orders.length === 0}
              onClick={exportOrdersCsv}
              className="h-9 px-3.5 rounded bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Экспорт CSV
            </button>
          </div>
        </div>

        {/* Status pills */}
        <div className="flex flex-wrap gap-1.5">
          {STATUS_LIST.map((s) => {
            const count =
              s.value === 'all'
                ? orders.length
                : orders.filter((o) => o.status === s.value).length;
            const active = statusFilter === s.value;
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setStatusFilter(s.value)}
                className={`h-7 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#102A83] text-white'
                    : 'bg-[#F6F7FA] border border-[#DDE2EC] text-[#334155] hover:border-[#102A83]'
                }`}
              >
                <span>{s.label}</span>
                <span className={`font-mono text-[10px] tabular-nums ${active ? 'text-white/80' : 'text-[#64748B]'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders list */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#DDE2EC] rounded-md p-8 text-center space-y-2">
          <Inbox className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="text-sm font-semibold text-[#0F172A]">Заявок пока нет</p>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            Все новые запросы коммерческих предложений из каталога и сообщения из раздела «Контакты»
            будут автоматически появляться в этой вкладке.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const meta = STATUS_META[order.status] ?? STATUS_META.new;
            const noteVal = noteDrafts[order.id] ?? order.managerNote ?? '';
            return (
              <article
                key={order.id}
                className="bg-white border border-[#DDE2EC] rounded-md overflow-hidden"
              >
                {/* Header */}
                <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#DDE2EC] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-[#102A83]">
                      {order.id}
                    </span>
                    <span className="text-xs text-[#64748B] tabular-nums">
                      {new Date(order.createdAt).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-white border border-[#DDE2EC] text-[#334155]">
                      {order.type === 'rfq' ? 'Запрос КП' : 'Обратная связь'}
                    </span>
                    {order.allowAnalogs && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#EEF2FB] text-[#102A83]">
                        Допускает аналоги
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={order.status}
                      onChange={(e) => void handleStatusChange(order.id, e.target.value as OrderStatus)}
                      aria-label={`Статус заявки ${order.id}`}
                      className={`h-8 px-2.5 text-xs font-semibold rounded border cursor-pointer ${meta.className}`}
                    >
                      <option value="new">Новая</option>
                      <option value="in_progress">В работе</option>
                      <option value="quoted">КП отправлено</option>
                      <option value="completed">Завершено</option>
                      <option value="cancelled">Отменено</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm(`Удалить заявку ${order.id}?`)) {
                          const res = await deleteOrder(order.id, mode, csrfToken);
                          if (res.ok) onNotify(`Заявка ${order.id} удалена.`);
                          else onNotify(res.message ?? 'Ошибка удаления.', true);
                        }
                      }}
                      title="Удалить заявку"
                      className="w-8 h-8 rounded hover:bg-red-50 text-[#64748B] hover:text-red-700 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-4 space-y-4">
                  {/* Client details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <div className="text-[#64748B]">Организация</div>
                      <div className="font-semibold text-[#0F172A] mt-0.5">{order.organization}</div>
                      {order.inn && (
                        <div className="font-mono text-[11px] text-[#475569]">ИНН {order.inn}</div>
                      )}
                    </div>
                    <div>
                      <div className="text-[#64748B]">Контактное лицо</div>
                      <div className="font-medium text-[#0F172A] mt-0.5">{order.contact}</div>
                    </div>
                    <div>
                      <div className="text-[#64748B]">Телефон</div>
                      <a
                        href={`tel:${order.phone.replace(/[^\d+]/g, '')}`}
                        className="mt-0.5 font-mono font-medium text-[#102A83] hover:underline inline-flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        {order.phone}
                      </a>
                    </div>
                    <div>
                      <div className="text-[#64748B]">Email</div>
                      {order.email ? (
                        <a
                          href={`mailto:${order.email}`}
                          className="mt-0.5 text-[#102A83] hover:underline inline-flex items-center gap-1 break-all"
                        >
                          <Mail className="w-3 h-3 shrink-0" />
                          {order.email}
                        </a>
                      ) : (
                        <div className="mt-0.5 text-[#94A3B8]">не указан</div>
                      )}
                    </div>
                  </div>

                  {/* Items table */}
                  {order.items.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0F172A]">
                          Запрошенные позиции ({order.items.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyItems(order)}
                          className="text-[#102A83] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          Скопировать
                        </button>
                      </div>
                      <div className="overflow-x-auto border border-[#DDE2EC] rounded">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#F8FAFC] border-b border-[#DDE2EC] text-[#64748B]">
                              <th className="py-1.5 px-3">Артикул</th>
                              <th className="py-1.5 px-3">Код клиента (1С)</th>
                              <th className="py-1.5 px-3">Производитель</th>
                              <th className="py-1.5 px-3">Наименование</th>
                              <th className="py-1.5 px-3 text-right">Кол-во</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF1F6]">
                            {order.items.map((item) => (
                              <tr key={`${order.id}-${item.id}`}>
                                <td className="py-1.5 px-3 font-mono font-semibold text-[#102A83] whitespace-nowrap">
                                  {item.partNumber}
                                </td>
                                <td className="py-1.5 px-3 font-mono text-[#334155] whitespace-nowrap">
                                  {item.clientPartNumber?.trim() || '—'}
                                </td>
                                <td className="py-1.5 px-3 text-[#475569] whitespace-nowrap">
                                  {item.vendorName}
                                </td>
                                <td className="py-1.5 px-3 text-[#0F172A]">{item.title}</td>
                                <td className="py-1.5 px-3 font-mono font-medium text-right whitespace-nowrap tabular-nums">
                                  {item.quantity} шт.
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Client comment */}
                  {order.comment && (
                    <div className="p-2.5 rounded bg-[#F6F7FA] border border-[#EEF1F6] text-xs">
                      <span className="font-semibold text-[#475569]">Комментарий клиента: </span>
                      <span className="text-[#0F172A] whitespace-pre-wrap">{order.comment}</span>
                    </div>
                  )}

                  {/* Manager note */}
                  <div className="flex flex-col sm:flex-row gap-2 pt-1 border-t border-[#EEF1F6]">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder="Внутренняя заметка менеджера (счёт, срок, комментарий)"
                      className="flex-1 h-8 px-3 text-xs border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveNote(order)}
                      className="h-8 px-3 rounded border border-[#102A83] text-[#102A83] hover:bg-[#EEF2FB] text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      Сохранить заметку
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

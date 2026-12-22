import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Globe,
  Loader2,
  Plus,
} from 'lucide-react';
import {
  formatCurrencyPrice,
  searchGlobalWarehouses,
  type LiveCurrency,
  type LiveOffer,
  type LiveSearchResponse,
} from '../lib/liveSearch';
import { useRfq } from '../context/RfqContext';
import { formatRuNumber } from '../utils/search';

interface GlobalLiveSearchSectionProps {
  query: string;
}

export function GlobalLiveSearchSection({ query }: GlobalLiveSearchSectionProps) {
  const { addCustomPart, items } = useRfq();
  const [currency, setCurrency] = useState<LiveCurrency>('RUB');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<LiveSearchResponse | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [qtyMap, setQtyMap] = useState<Record<string, string>>({});

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 2) {
      setData(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    searchGlobalWarehouses(trimmed, currency, false, controller.signal)
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setData(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [trimmed, currency]);

  const filteredOffers = useMemo(() => {
    const list = data?.offers ?? [];
    if (!inStockOnly) return list;
    return list.filter((o) => o.stock > 0);
  }, [data, inStockOnly]);

  // Stay unobtrusive if search is too short or no global providers are configured yet
  if (trimmed.length < 2) return null;
  if (!loading && (!data || !data.enabled || data.configuredProviders.length === 0)) {
    return null;
  }

  const handleAddOffer = (offer: LiveOffer) => {
    const rawQty = qtyMap[offer.id] ?? String(offer.moq || 1);
    const parsed = parseInt(rawQty, 10);
    const qty = Number.isFinite(parsed) && parsed > 0 ? parsed : offer.moq || 1;
    const priceSuffix =
      offer.unitPrice !== null ? ` · ориентир ${formatCurrencyPrice(offer.unitPrice, offer.currency)}` : '';
    addCustomPart(
      offer.partNumber,
      qty,
      offer.manufacturer,
      `${offer.warehouseLabel} (${offer.leadTimeLabel})${priceSuffix}`
    );
  };

  return (
    <section className="bg-white border border-[#C4CCDC] rounded-md overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 bg-[#EEF2FB] border-b border-[#DDE2EC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#102A83] shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Live-поиск по мировым складам: <span className="font-mono text-[#102A83]">{trimmed}</span>
            </h2>
            <p className="text-[11px] text-[#475569]">
              {loading
                ? 'Опрашиваем подключённые склады Европы, США и Азии в реальном времени...'
                : `Найдено предложений: ${filteredOffers.length}${
                    data?.elapsedMs ? ` · ${(data.elapsedMs / 1000).toFixed(1)} с` : ''
                  }`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#334155] cursor-pointer mr-1">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-[#102A83]"
            />
            В наличии
          </label>
          <div className="inline-flex rounded border border-[#C4CCDC] bg-white overflow-hidden text-xs font-medium">
            {(['RUB', 'USD', 'EUR'] as LiveCurrency[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrency(cur)}
                className={`h-7 px-2.5 cursor-pointer transition-colors ${
                  currency === cur
                    ? 'bg-[#102A83] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {cur === 'RUB' ? '₽ RUB' : cur === 'USD' ? '$ USD' : '€ EUR'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div className="p-6 flex items-center justify-center gap-2.5 text-sm text-[#475569]">
          <Loader2 className="w-4 h-4 animate-spin text-[#102A83]" />
          <span>Загружаем актуальные остатки и цены с мировых складов...</span>
        </div>
      ) : filteredOffers.length === 0 ? (
        <div className="p-5 text-xs text-[#64748B]">
          По запросу <span className="font-mono text-[#0F172A]">{trimmed}</span> на подключённых
          мировых складах {inStockOnly ? 'в наличии ' : ''}предложений не найдено. Вы можете
          отправить артикул в запрос КП для ручного подбора менеджером.
        </div>
      ) : (
        <div className="overflow-x-auto eng-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#DDE2EC] text-[#475569]">
                <th className="py-2 pl-4 pr-3">Артикул / Бренд</th>
                <th className="py-2 px-3">Склад и статус</th>
                <th className="py-2 px-3">Наличие / MOQ</th>
                <th className="py-2 px-3">Срок</th>
                <th className="py-2 px-3 text-right">Цена</th>
                <th className="py-2 pl-2 pr-4 text-right">Запрос КП</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6]">
              {filteredOffers.map((offer) => {
                const isExpanded = expandedId === offer.id;
                const qtyVal = qtyMap[offer.id] ?? String(offer.moq || 1);
                const inRfq = items.find(
                  (i) => i.id === `custom:${offer.partNumber.trim().toLowerCase()}`
                );
                return (
                  <tr key={offer.id} className="hover:bg-[#F8FAFC] align-top">
                    <td className="py-3 pl-4 pr-3 max-w-[230px]">
                      <div className="font-mono font-semibold text-[#102A83] break-words">
                        {offer.partNumber}
                      </div>
                      <div className="text-[#475569] font-medium">{offer.manufacturer}</div>
                      {offer.description && (
                        <div className="text-[11px] text-[#64748B] line-clamp-2 mt-0.5">
                          {offer.description}
                        </div>
                      )}
                      {offer.datasheetUrl && (
                        <a
                          href={offer.datasheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#102A83] hover:underline"
                        >
                          <FileText className="w-3 h-3" />
                          PDF
                        </a>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium ${
                          offer.tier === 'franchised'
                            ? 'bg-[#EEF2FB] text-[#102A83] border-[#102A83]/20'
                            : 'bg-[#F6F7FA] text-[#334155] border-[#DDE2EC]'
                        }`}
                      >
                        {offer.warehouseLabel}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                      {offer.stock > 0 ? (
                        <div className="font-mono font-semibold text-emerald-800">
                          {formatRuNumber(offer.stock)} шт.
                        </div>
                      ) : (
                        <div className="text-[#92400E] font-medium">Под заказ</div>
                      )}
                      <div className="text-[11px] text-[#64748B]">
                        MOQ: {formatRuNumber(offer.moq)}
                        {offer.packMultiple > 1 ? ` · крат. ${formatRuNumber(offer.packMultiple)}` : ''}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-[#334155]">
                        <Clock className="w-3 h-3 text-[#64748B]" />
                        {offer.leadTimeLabel}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="font-mono font-semibold text-[#0F172A] tabular-nums">
                        {formatCurrencyPrice(offer.unitPrice, offer.currency)}
                      </div>
                      {offer.priceBreaks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : offer.id)}
                          className="mt-0.5 text-[11px] text-[#102A83] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          От объёма
                          {isExpanded ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      )}
                      {isExpanded && offer.priceBreaks.length > 1 && (
                        <div className="mt-1.5 p-2 rounded bg-[#F6F7FA] border border-[#DDE2EC] text-left space-y-0.5">
                          {offer.priceBreaks.slice(0, 5).map((b) => (
                            <div
                              key={b.qty}
                              className="flex justify-between gap-3 font-mono text-[11px] tabular-nums"
                            >
                              <span className="text-[#64748B]">{formatRuNumber(b.qty)}+ шт.</span>
                              <span className="text-[#0F172A] font-medium">
                                {formatCurrencyPrice(b.price, offer.currency)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>

                    <td className="py-3 pl-2 pr-4 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={qtyVal}
                          onChange={(e) =>
                            setQtyMap((prev) => ({ ...prev, [offer.id]: e.target.value }))
                          }
                          aria-label={`Количество для ${offer.partNumber}`}
                          className="w-16 h-8 px-2 text-xs font-mono tabular-nums border border-[#C4CCDC] rounded bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddOffer(offer)}
                          className={`h-8 px-2.5 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                            inRfq
                              ? 'bg-[#EEF2FB] text-[#102A83] border border-[#102A83]/30'
                              : 'bg-[#102A83] hover:bg-[#0B1E61] text-white'
                          }`}
                        >
                          {inRfq ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          {inRfq ? `(${inRfq.quantity})` : 'В КП'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

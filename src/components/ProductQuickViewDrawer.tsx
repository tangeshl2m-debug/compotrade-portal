import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Clock,
  ExternalLink,
  FileText,
  Plus,
  QrCode,
  Scale,
  X,
} from 'lucide-react';
import type { Product } from '../types/catalog';
import { getCategoryBySlug, getSubcategoryName } from '../data/categories';
import { useRfq } from '../context/RfqContext';
import { useCompare } from '../context/CompareContext';
import { formatRuNumber } from '../utils/search';
import { resolveAssetUrl } from '../utils/assets';

interface ProductQuickViewDrawerProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductQuickViewDrawer({ product, onClose }: ProductQuickViewDrawerProps) {
  const { addProduct, items, showToast } = useRfq();
  const { isCompared, toggleCompare } = useCompare();
  const [qty, setQty] = useState<string>('1');

  useEffect(() => {
    if (product) {
      setQty(String(product.moq ?? 1));
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const category = getCategoryBySlug(product.categorySlug);
  const subName = getSubcategoryName(product.categorySlug, product.subcategorySlug);
  const imgSrc = resolveAssetUrl(product.imageUrl);
  const inRfq = items.find((i) => i.id === product.slug);
  const compared = isCompared(product.slug);
  const specEntries = Object.entries(product.specs);

  const handleAdd = () => {
    const parsed = parseInt(qty, 10);
    addProduct(product, Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
  };

  const handleCompare = () => {
    const res = toggleCompare(product.slug);
    if (res === 'limit') {
      showToast('В сравнении максимум 4 позиции');
    } else if (res === 'added') {
      showToast(`Добавлено в сравнение: ${product.partNumber}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Быстрый просмотр: ${product.partNumber}`}
    >
      <div className="fixed inset-0 bg-[#0F172A]/45" onClick={onClose} />

      <div className="relative w-full max-w-[520px] bg-white h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DDE2EC] flex items-start justify-between gap-3 bg-[#F6F7FA]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EEF2FB] text-[#102A83]">
                {product.vendorName}
              </span>
              {category && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-white border border-[#DDE2EC] text-[#475569]">
                  {subName ?? category.shortName}
                </span>
              )}
            </div>
            <h2 className="font-mono text-base font-bold text-[#0F172A] break-words">
              {product.partNumber}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть предпросмотр"
            className="w-9 h-9 inline-flex items-center justify-center rounded border border-[#DDE2EC] bg-white text-[#475569] hover:text-[#0F172A] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto eng-scroll p-5 space-y-5">
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            {imgSrc && (
              <div className="w-full sm:w-32 h-32 rounded border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-center p-2 shrink-0">
                <img
                  src={imgSrc}
                  alt={product.partNumber}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            )}
            <div className="space-y-2 min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#0F172A] leading-snug">{product.title}</p>
              <p className="text-xs text-[#475569] leading-relaxed">{product.summary}</p>
            </div>
          </div>

          {/* Availability & conditions strip */}
          <div className="p-3.5 rounded-md bg-[#F6F7FA] border border-[#DDE2EC] flex flex-wrap items-center gap-2 text-xs">
            {product.availabilityType === 'in_stock' ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                В наличии
                {typeof product.stockCount === 'number' && ` (${formatRuNumber(product.stockCount)} шт.)`}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#92400E] bg-[#FEF3C7] border border-amber-200 rounded px-2 py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                Под заказ
              </span>
            )}

            <span className="inline-flex items-center gap-1 text-[#334155] bg-white border border-[#DDE2EC] rounded px-2 py-0.5">
              <Clock className="w-3 h-3 text-[#102A83]" />
              {product.leadTime || (product.availabilityType === 'in_stock' ? '1–2 р. дн.' : 'По запросу')}
            </span>

            {product.moq && (
              <span className="text-[#334155] bg-white border border-[#DDE2EC] rounded px-2 py-0.5 tabular-nums">
                MOQ: {formatRuNumber(product.moq)} шт.
              </span>
            )}

            {product.packMultiple && (
              <span className="text-[#334155] bg-white border border-[#DDE2EC] rounded px-2 py-0.5 tabular-nums">
                Кратность: {formatRuNumber(product.packMultiple)}
              </span>
            )}

            {product.honestSign && (
              <span
                className="inline-flex items-center gap-1 font-medium text-[#0F766E] bg-teal-50 border border-teal-200 rounded px-2 py-0.5"
                title="Позиция подлежит обязательной маркировке «Честный знак» и передаче кодов по ЭДО"
              >
                <QrCode className="w-3 h-3" />
                Честный знак
              </span>
            )}
          </div>

          {/* Specs table */}
          {specEntries.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[#475569]">Технические характеристики</h3>
              <div className="border border-[#DDE2EC] rounded-md overflow-hidden">
                <dl className="divide-y divide-[#EEF1F6] text-xs">
                  {specEntries.map(([k, v]) => (
                    <div
                      key={k}
                      className="px-3 py-2 flex items-start justify-between gap-3 bg-white even:bg-[#F8FAFC]"
                    >
                      <dt className="text-[#64748B]">{k}</dt>
                      <dd className="font-mono text-[#0F172A] text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )}

          {/* Links */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {product.datasheetUrl && (
              <a
                href={product.datasheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded border border-[#C4CCDC] bg-white hover:border-[#102A83] text-xs font-medium text-[#102A83] inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                Открыть PDF даташит
              </a>
            )}
            <button
              type="button"
              onClick={handleCompare}
              className={`h-9 px-3 rounded border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                compared
                  ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                  : 'bg-white border-[#C4CCDC] text-[#334155] hover:border-[#102A83] hover:text-[#102A83]'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              {compared ? 'В сравнении' : 'Сравнить'}
            </button>
            <Link
              to={`/product/${product.slug}`}
              onClick={onClose}
              className="h-9 px-3 rounded border border-[#C4CCDC] bg-white hover:border-[#102A83] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#102A83]" />
              Полная карточка
            </Link>
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="px-5 py-3.5 border-t border-[#DDE2EC] bg-[#F6F7FA] flex items-center gap-2.5">
          <label className="sr-only" htmlFor="qv-qty">
            Количество
          </label>
          <input
            id="qv-qty"
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-20 h-10 px-2.5 text-sm font-mono tabular-nums border border-[#C4CCDC] rounded bg-white text-[#0F172A] focus:border-[#102A83] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAdd}
            className={`flex-1 h-10 px-4 rounded-md text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              inRfq
                ? 'bg-[#EEF2FB] text-[#102A83] border border-[#102A83]/30 hover:bg-[#dfe6f7]'
                : 'bg-[#102A83] hover:bg-[#0B1E61] text-white'
            }`}
          >
            {inRfq ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {inRfq ? `В запросе КП (${inRfq.quantity} шт.)` : 'Добавить в запрос КП'}
          </button>
        </div>
      </div>
    </div>
  );
}

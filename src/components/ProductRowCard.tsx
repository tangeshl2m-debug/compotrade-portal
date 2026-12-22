import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, FileText, Plus, QrCode, Scale } from 'lucide-react';
import type { Product } from '../types/catalog';
import { useRfq } from '../context/RfqContext';
import { useCompare } from '../context/CompareContext';
import { formatRuNumber } from '../utils/search';
import { resolveAssetUrl } from '../utils/assets';

interface ProductRowProps {
  product: Product;
  showCategoryBadge?: boolean;
  categoryName?: string;
  onQuickView?: (product: Product) => void;
}

export function ProductTableRow({ product, onQuickView }: ProductRowProps) {
  const { addProduct, items, showToast } = useRfq();
  const { isCompared, toggleCompare } = useCompare();
  const [qty, setQty] = useState<string>(String(product.moq ?? 1));
  const inRfq = items.find((i) => i.id === product.slug);
  const compared = isCompared(product.slug);
  const topSpecs = Object.entries(product.specs).slice(0, 2);
  const imgSrc = resolveAssetUrl(product.imageUrl);

  const handleAdd = () => {
    const parsed = parseInt(qty, 10);
    addProduct(product, Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
  };

  const handleCompare = () => {
    const result = toggleCompare(product.slug);
    if (result === 'limit') {
      showToast('В сравнении максимум 4 позиции');
    } else if (result === 'added') {
      showToast(`Добавлено в сравнение: ${product.partNumber}`);
    }
  };

  return (
    <tr className="border-b border-[#DDE2EC] last:border-b-0 hover:bg-[#F8FAFC] transition-colors">
      <td className="py-3.5 pl-4 pr-3 align-top w-[235px]">
        <div className="flex items-start gap-2.5">
          {imgSrc && (
            <Link
              to={`/product/${product.slug}`}
              className="w-11 h-11 rounded border border-[#E2E8F0] bg-white flex items-center justify-center p-0.5 shrink-0"
              aria-hidden="true"
              tabIndex={-1}
            >
              <img src={imgSrc} alt="" className="max-w-full max-h-full object-contain" loading="lazy" />
            </Link>
          )}
          <div className="min-w-0">
            <Link
              to={`/product/${product.slug}`}
              className="font-mono text-sm font-semibold text-[#102A83] hover:text-[#0B1E61] hover:underline break-words block"
            >
              {product.partNumber}
            </Link>
            <Link
              to={`/catalog?vendor=${encodeURIComponent(product.vendorName)}`}
              className="inline-block mt-0.5 text-xs font-medium text-[#475569] hover:text-[#102A83]"
            >
              {product.vendorName}
            </Link>
          </div>
        </div>
      </td>
      <td className="py-3.5 px-3 align-top min-w-[215px]">
        <Link
          to={`/product/${product.slug}`}
          className="text-sm font-medium text-[#0F172A] hover:text-[#102A83] leading-snug block"
        >
          {product.title}
        </Link>
        {topSpecs.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#475569]">
            {topSpecs.map(([k, v]) => (
              <span key={k}>
                <span className="text-[#64748B]">{k}:</span>{' '}
                <span className="font-mono text-[11px] text-[#0F172A]">{v}</span>
              </span>
            ))}
          </div>
        )}
      </td>
      <td className="py-3.5 px-3 align-top w-[155px] whitespace-nowrap">
        {product.availabilityType === 'in_stock' ? (
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              В наличии
            </span>
            {typeof product.stockCount === 'number' && (
              <div className="mt-1 text-xs text-[#475569] tabular-nums">
                {formatRuNumber(product.stockCount)} шт.
              </div>
            )}
          </div>
        ) : (
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] bg-[#FEF3C7] border border-amber-200 rounded px-2 py-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
              Под заказ
            </span>
          </div>
        )}
        <div className="mt-0.5 text-[11px] text-[#64748B]">
          {product.leadTime || (product.availabilityType === 'in_stock' ? '1–2 р. дн.' : 'Срок по КП')}
        </div>
        {(product.moq || product.packMultiple) && (
          <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
            {product.moq ? `MOQ: ${formatRuNumber(product.moq)}` : ''}
            {product.moq && product.packMultiple ? ' · ' : ''}
            {product.packMultiple ? `крат. ${formatRuNumber(product.packMultiple)}` : ''}
          </div>
        )}
        {product.honestSign && (
          <span
            className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-[#0F766E] bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5"
            title="Маркировка «Честный знак» и ЭДО"
          >
            <QrCode className="w-2.5 h-2.5" />
            Честный знак
          </span>
        )}
      </td>
      <td className="py-3.5 px-3 align-top w-[80px] whitespace-nowrap">
        {product.datasheetUrl ? (
          <a
            href={product.datasheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#102A83] hover:underline"
            title="Открыть техническое описание PDF"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            PDF
          </a>
        ) : (
          <span className="text-xs text-[#94A3B8]">по запросу</span>
        )}
      </td>
      <td className="py-3.5 pl-2 pr-4 align-top w-[265px]">
        <div className="flex items-center gap-1.5 justify-end">
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              title="Быстрый просмотр"
              aria-label={`Быстрый просмотр ${product.partNumber}`}
              className="w-8 h-8 rounded inline-flex items-center justify-center border border-[#C4CCDC] bg-white text-[#475569] hover:border-[#102A83] hover:text-[#102A83] transition-colors cursor-pointer shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleCompare}
            title={compared ? 'Убрать из сравнения' : 'Добавить к сравнению'}
            aria-label={compared ? `Убрать ${product.partNumber} из сравнения` : `Сравнить ${product.partNumber}`}
            className={`w-8 h-8 rounded inline-flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
              compared
                ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                : 'bg-white border-[#C4CCDC] text-[#64748B] hover:border-[#102A83] hover:text-[#102A83]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-label={`Количество для ${product.partNumber}`}
            className="w-16 h-8 px-2 text-xs font-mono tabular-nums border border-[#C4CCDC] rounded bg-white text-[#0F172A] focus:border-[#102A83] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAdd}
            className={`h-8 px-3 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              inRfq
                ? 'bg-[#EEF2FB] text-[#102A83] border border-[#102A83]/30 hover:bg-[#dfe6f7]'
                : 'bg-[#102A83] text-white hover:bg-[#0B1E61]'
            }`}
          >
            {inRfq ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {inRfq ? `(${inRfq.quantity})` : 'В запрос КП'}
          </button>
        </div>
      </td>
    </tr>
  );
}

export function ProductMobileCard({ product, categoryName, onQuickView }: ProductRowProps) {
  const { addProduct, items, showToast } = useRfq();
  const { isCompared, toggleCompare } = useCompare();
  const [qty, setQty] = useState<string>(String(product.moq ?? 1));
  const inRfq = items.find((i) => i.id === product.slug);
  const compared = isCompared(product.slug);
  const topSpecs = Object.entries(product.specs).slice(0, 2);
  const imgSrc = resolveAssetUrl(product.imageUrl);

  const handleAdd = () => {
    const parsed = parseInt(qty, 10);
    addProduct(product, Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
  };

  const handleCompare = () => {
    const result = toggleCompare(product.slug);
    if (result === 'limit') {
      showToast('В сравнении максимум 4 позиции');
    } else if (result === 'added') {
      showToast(`Добавлено в сравнение: ${product.partNumber}`);
    }
  };

  return (
    <div className="bg-white border border-[#DDE2EC] rounded-md p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          {imgSrc && (
            <Link
              to={`/product/${product.slug}`}
              className="w-12 h-12 rounded border border-[#E2E8F0] bg-white flex items-center justify-center p-0.5 shrink-0"
              aria-hidden="true"
              tabIndex={-1}
            >
              <img src={imgSrc} alt="" className="max-w-full max-h-full object-contain" loading="lazy" />
            </Link>
          )}
          <div className="min-w-0">
            <Link
              to={`/product/${product.slug}`}
              className="font-mono text-sm font-semibold text-[#102A83] hover:underline break-words block"
            >
              {product.partNumber}
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#475569]">
              <Link
                to={`/catalog?vendor=${encodeURIComponent(product.vendorName)}`}
                className="font-medium hover:text-[#102A83]"
              >
                {product.vendorName}
              </Link>
              {categoryName && <span className="text-[#64748B]">/ {categoryName}</span>}
            </div>
          </div>
        </div>
        {product.availabilityType === 'in_stock' ? (
          <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5">
            {typeof product.stockCount === 'number'
              ? `${formatRuNumber(product.stockCount)} шт.`
              : 'В наличии'}
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center text-[11px] font-medium text-[#92400E] bg-[#FEF3C7] border border-amber-200 rounded px-2 py-0.5">
            Под заказ
          </span>
        )}
      </div>

      <Link
        to={`/product/${product.slug}`}
        className="mt-2 block text-sm font-medium text-[#0F172A] leading-snug hover:text-[#102A83]"
      >
        {product.title}
      </Link>

      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
        <span>
          {product.leadTime || (product.availabilityType === 'in_stock' ? 'Отгрузка 1–2 р. дн.' : 'Срок по КП')}
        </span>
        {product.moq && <span className="tabular-nums">· MOQ {formatRuNumber(product.moq)}</span>}
        {product.packMultiple && (
          <span className="tabular-nums">· крат. {formatRuNumber(product.packMultiple)}</span>
        )}
        {product.honestSign && (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#0F766E] bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5">
            <QrCode className="w-2.5 h-2.5" />
            Честный знак
          </span>
        )}
      </div>

      {topSpecs.length > 0 && (
        <dl className="mt-2.5 grid grid-cols-1 gap-1 text-xs border-t border-[#EEF1F6] pt-2">
          {topSpecs.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <dt className="text-[#64748B]">{k}</dt>
              <dd className="font-mono text-[11px] text-[#0F172A] text-right">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-3 pt-3 border-t border-[#EEF1F6] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#102A83] hover:underline cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Обзор
            </button>
          )}
          {product.datasheetUrl && (
            <a
              href={product.datasheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#102A83] hover:underline"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </a>
          )}
          <button
            type="button"
            onClick={handleCompare}
            className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
              compared ? 'text-[#B45309]' : 'text-[#475569] hover:text-[#102A83]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            {compared ? 'В сравн.' : 'Сравн.'}
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-label={`Количество для ${product.partNumber}`}
            className="w-14 h-9 px-2 text-xs font-mono tabular-nums border border-[#C4CCDC] rounded bg-white text-[#0F172A]"
          />
          <button
            type="button"
            onClick={handleAdd}
            className={`h-9 px-3 rounded text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              inRfq
                ? 'bg-[#EEF2FB] text-[#102A83] border border-[#102A83]/30'
                : 'bg-[#102A83] text-white hover:bg-[#0B1E61]'
            }`}
          >
            {inRfq ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {inRfq ? `(${inRfq.quantity})` : 'В запрос'}
          </button>
        </div>
      </div>
    </div>
  );
}

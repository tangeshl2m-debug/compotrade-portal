import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, FileText, Plus } from 'lucide-react';
import type { Product } from '../types/catalog';
import { useRfq } from '../context/RfqContext';
import { formatRuNumber } from '../utils/search';

interface ProductRowProps {
  product: Product;
  showCategoryBadge?: boolean;
  categoryName?: string;
}

export function ProductTableRow({ product }: ProductRowProps) {
  const { addProduct, items } = useRfq();
  const [qty, setQty] = useState<string>(String(product.moq ?? 1));
  const inRfq = items.find((i) => i.id === product.slug);
  const topSpecs = Object.entries(product.specs).slice(0, 2);

  const handleAdd = () => {
    const parsed = parseInt(qty, 10);
    addProduct(product, Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
  };

  return (
    <tr className="border-b border-[#DDE2EC] last:border-b-0 hover:bg-[#F8FAFC] transition-colors">
      <td className="py-3.5 pl-4 pr-3 align-top w-[210px]">
        <Link
          to={`/product/${product.slug}`}
          className="font-mono text-sm font-semibold text-[#102A83] hover:text-[#0B1E61] hover:underline break-words block"
        >
          {product.partNumber}
        </Link>
        <Link
          to={`/catalog?vendor=${encodeURIComponent(product.vendorName)}`}
          className="inline-block mt-1 text-xs font-medium text-[#475569] hover:text-[#102A83]"
        >
          {product.vendorName}
        </Link>
      </td>
      <td className="py-3.5 px-3 align-top min-w-[230px]">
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
        {product.moq && (
          <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
            MOQ: {formatRuNumber(product.moq)}
          </div>
        )}
      </td>
      <td className="py-3.5 px-3 align-top w-[90px] whitespace-nowrap">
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
      <td className="py-3.5 pl-3 pr-4 align-top w-[210px]">
        <div className="flex items-center gap-2 justify-end">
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
            {inRfq ? `В запросе (${inRfq.quantity})` : 'В запрос КП'}
          </button>
        </div>
      </td>
    </tr>
  );
}

export function ProductMobileCard({ product, categoryName }: ProductRowProps) {
  const { addProduct, items } = useRfq();
  const [qty, setQty] = useState<string>(String(product.moq ?? 1));
  const inRfq = items.find((i) => i.id === product.slug);
  const topSpecs = Object.entries(product.specs).slice(0, 2);

  const handleAdd = () => {
    const parsed = parseInt(qty, 10);
    addProduct(product, Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
  };

  return (
    <div className="bg-white border border-[#DDE2EC] rounded-md p-4">
      <div className="flex items-start justify-between gap-3">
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
            {categoryName && (
              <span className="text-[#64748B]">/ {categoryName}</span>
            )}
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
        <div className="flex items-center gap-2">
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
          {product.moq && (
            <span className="text-[11px] text-[#64748B] tabular-nums">
              MOQ {formatRuNumber(product.moq)}
            </span>
          )}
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

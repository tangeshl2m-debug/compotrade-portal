import { Link, useLocation } from 'react-router-dom';
import { Scale, X } from 'lucide-react';
import { useCompare } from '../context/CompareContext';
import { useRfq } from '../context/RfqContext';
import { useContent } from '../context/ContentContext';

export function CompareBar() {
  const { slugs, removeCompare, clearCompare } = useCompare();
  const { isDrawerOpen } = useRfq();
  const { getProductBySlug } = useContent();
  const { pathname } = useLocation();
  if (slugs.length === 0 || pathname === '/compare' || isDrawerOpen) return null;

  const products = slugs
    .map((s) => getProductBySlug(s))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  if (products.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[920px] bg-[#0F172A] text-white border border-[#334155] rounded-md shadow-xl px-3.5 py-2.5 print:hidden"
      role="region"
      aria-label="Панель сравнения товаров"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F59E0B] shrink-0">
            <Scale className="w-4 h-4" />
            Сравнение ({products.length}/4):
          </span>
          {products.map((p) => (
            <span
              key={p.slug}
              className="inline-flex items-center gap-1 font-mono text-[11px] bg-[#1E293B] border border-[#334155] rounded px-2 py-0.5 text-[#E2E8F0]"
            >
              <span className="truncate max-w-[120px]">{p.partNumber}</span>
              <button
                type="button"
                onClick={() => removeCompare(p.slug)}
                aria-label={`Убрать ${p.partNumber} из сравнения`}
                className="text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <button
            type="button"
            onClick={clearCompare}
            className="text-xs text-[#94A3B8] hover:text-white cursor-pointer px-2"
          >
            Очистить
          </button>
          <Link
            to="/compare"
            className="h-8 px-3.5 rounded bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            Сравнить характеристики
          </Link>
        </div>
      </div>
    </div>
  );
}

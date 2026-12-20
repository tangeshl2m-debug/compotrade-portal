import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Plus, Printer, Scale, Trash2 } from 'lucide-react';
import { useCompare } from '../context/CompareContext';
import { useRfq } from '../context/RfqContext';
import { useContent } from '../context/ContentContext';
import { resolveAssetUrl } from '../utils/assets';
import { formatRuNumber } from '../utils/search';
import { usePageMeta } from '../hooks/usePageMeta';
import { BrandLogo } from '../components/BrandLogo';

const PRESETS = [
  {
    label: 'Радары Continental',
    slugs: ['continental-ars308-21', 'continental-ars408-21', 'continental-srr308-21'],
  },
  {
    label: 'Приводы и инверторы BRUSA',
    slugs: ['brusa-dmc514', 'brusa-dmc544', 'brusa-hsm1-6-17-12', 'brusa-hsm1-10-18-22'],
  },
  {
    label: 'GPS-модули Quectel',
    slugs: ['quectel-l26-m33', 'quectel-l80-m39'],
  },
];

export function ComparePage() {
  usePageMeta(
    'Сравнение моделей — ООО «Компотрейд»',
    'Сопоставление технических характеристик до 4 моделей электронных компонентов, радаров и электроприводов с подсветкой отличий и печатью в PDF.'
  );

  const { slugs, removeCompare, clearCompare, setCompareList } = useCompare();
  const { addProduct } = useRfq();
  const { getProductBySlug, company: COMPANY } = useContent();
  const [diffOnly, setDiffOnly] = useState(false);

  const products = useMemo(
    () =>
      slugs
        .map((s) => getProductBySlug(s))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [slugs]
  );

  const specKeys = useMemo(() => {
    const ordered: string[] = [];
    products.forEach((p) => {
      Object.keys(p.specs).forEach((k) => {
        if (!ordered.includes(k)) ordered.push(k);
      });
    });
    return ordered;
  }, [products]);

  const rows = useMemo(() => {
    return specKeys
      .map((key) => {
        const values = products.map((p) => p.specs[key] ?? '—');
        const unique = new Set(values);
        return { key, values, differs: unique.size > 1 };
      })
      .filter((r) => !diffOnly || r.differs);
  }, [specKeys, products, diffOnly]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Print-only header */}
      <div className="hidden print:flex items-center justify-between border-b border-[#0F172A] pb-3 mb-4">
        <BrandLogo variant="color" className="h-7 w-auto" />
        <div className="text-right text-xs text-[#334155]">
          <p className="font-semibold text-[#0F172A]">{COMPANY.legalName} · ИНН {COMPANY.inn}</p>
          <p>{COMPANY.phones[0].display} · {COMPANY.email} · www.compotrade.ru</p>
        </div>
      </div>

      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex items-center gap-1.5 print:hidden">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <Link to="/catalog" className="hover:text-[#102A83]">Каталог</Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium">Сравнение</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Сравнение характеристик
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            До 4 позиций одновременно с подсветкой различающихся параметров.
          </p>
        </div>

        {products.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={diffOnly}
                onChange={(e) => setDiffOnly(e.target.checked)}
                className="w-4 h-4 rounded accent-[#102A83]"
              />
              Только отличия
            </label>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3.5 rounded border border-[#C4CCDC] bg-white hover:bg-[#F6F7FA] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Распечатать / PDF
            </button>
            <button
              type="button"
              onClick={clearCompare}
              className="h-9 px-3 rounded text-xs text-[#64748B] hover:text-red-700 cursor-pointer"
            >
              Очистить список
            </button>
          </div>
        )}
      </div>

      {/* Quick presets */}
      <div className="flex flex-wrap items-center gap-2 text-xs print:hidden">
        <span className="text-[#64748B]">Готовые подборки:</span>
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => setCompareList(preset.slugs)}
            className="px-2.5 py-1 rounded bg-white border border-[#C4CCDC] text-[#102A83] hover:border-[#102A83] hover:bg-[#EEF2FB] font-medium cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {products.length === 0 ? (
        <div className="bg-white border border-[#DDE2EC] rounded-md p-8 space-y-4">
          <Scale className="w-7 h-7 text-[#102A83]" />
          <h2 className="text-lg font-semibold text-[#0F172A]">Список сравнения пуст</h2>
          <p className="text-sm text-[#475569] max-w-[58ch]">
            Нажмите иконку весов рядом с позициями в каталоге или карточке товара — либо выберите
            одну из готовых инженерных подборок выше.
          </p>
          <Link
            to="/catalog"
            className="inline-flex items-center h-10 px-4 rounded-md bg-[#102A83] text-white text-sm font-medium"
          >
            Перейти в каталог
          </Link>
        </div>
      ) : (
        <div className="bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
          <div className="overflow-x-auto eng-scroll">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#DDE2EC] align-top">
                  <th className="w-[210px] p-4 bg-[#F1F4F9] text-xs font-semibold text-[#475569]">
                    Параметр
                  </th>
                  {products.map((p) => {
                    const imgSrc = resolveAssetUrl(p.imageUrl);
                    return (
                      <th key={p.slug} className="p-4 border-l border-[#DDE2EC] min-w-[200px] bg-white">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <Link
                            to={`/product/${p.slug}`}
                            className="font-mono text-sm font-semibold text-[#102A83] hover:underline"
                          >
                            {p.partNumber}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeCompare(p.slug)}
                            aria-label={`Удалить ${p.partNumber}`}
                            className="text-[#94A3B8] hover:text-red-700 cursor-pointer print:hidden"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {imgSrc && (
                          <div className="mb-2.5 h-24 rounded border border-[#EEF1F6] bg-[#F8FAFC] flex items-center justify-center p-2">
                            <img
                              src={imgSrc}
                              alt={p.title}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                        )}
                        <div className="text-xs font-medium text-[#0F172A] leading-snug mb-1">
                          {p.title}
                        </div>
                        <div className="text-[11px] font-normal text-[#64748B]">{p.vendorName}</div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5 print:hidden">
                          <button
                            type="button"
                            onClick={() => addProduct(p, p.moq ?? 1)}
                            className="h-7 px-2.5 rounded bg-[#102A83] hover:bg-[#0B1E61] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />В запрос КП
                          </button>
                          {p.datasheetUrl && (
                            <a
                              href={p.datasheetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="h-7 px-2 rounded border border-[#C4CCDC] text-[11px] font-medium text-[#102A83] inline-flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3" />PDF
                            </a>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6] text-xs">
                <tr>
                  <td className="p-3.5 bg-[#F8FAFC] font-medium text-[#475569]">Доступность</td>
                  {products.map((p) => (
                    <td key={p.slug} className="p-3.5 border-l border-[#DDE2EC]">
                      {p.availabilityType === 'in_stock' ? (
                        <span className="text-emerald-800 font-medium">
                          В наличии
                          {typeof p.stockCount === 'number'
                            ? ` (${formatRuNumber(p.stockCount)} шт.)`
                            : ''}
                        </span>
                      ) : (
                        <span className="text-[#92400E] font-medium">Под заказ</span>
                      )}
                    </td>
                  ))}
                </tr>

                {rows.map((row) => (
                  <tr key={row.key} className={row.differs ? 'bg-[#FEF3C7]/35' : ''}>
                    <td className="p-3.5 bg-[#F8FAFC] font-medium text-[#475569]">
                      {row.key}
                    </td>
                    {row.values.map((val, idx) => (
                      <td
                        key={`${row.key}-${idx}`}
                        className={`p-3.5 border-l border-[#DDE2EC] font-mono text-[12px] ${
                          row.differs ? 'text-[#0F172A] font-medium' : 'text-[#334155]'
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}

                {rows.length === 0 && (
                  <tr>
                    <td colSpan={products.length + 1} className="p-6 text-center text-[#64748B]">
                      Все указанные характеристики совпадают. Снимите галочку «Только отличия».
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

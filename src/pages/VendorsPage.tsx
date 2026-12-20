import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { CATEGORIES } from '../data/categories';
import { usePageMeta } from '../hooks/usePageMeta';

const ALPHABET = ['ALL', '0-9', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

export function VendorsPage() {
  const { vendors: VENDORS, products: PRODUCTS } = useContent();
  usePageMeta(
    'Производители электронных компонентов — ООО «Компотрейд»',
    'Полный очищенный справочник производителей электронных компонентов, поставляемых ООО «Компотрейд»: Continental, BRUSA, Quectel, LORD, Lano Photonics, Vishay, Murata, TDK и более 160 брендов.'
  );

  const [search, setSearch] = useState('');
  const [letter, setLetter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const productCountByVendor = useMemo(() => {
    const map = new Map<string, number>();
    PRODUCTS.forEach((p) => {
      const key = p.vendorName.toLowerCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    });
    return map;
  }, []);

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VENDORS.filter((v) => {
      if (featuredOnly && !v.featured) return false;
      if (categoryFilter && !v.categorySlugs.includes(categoryFilter)) return false;
      if (q && !v.name.toLowerCase().includes(q) && !(v.specialization ?? '').toLowerCase().includes(q)) {
        return false;
      }
      if (letter === '0-9') {
        return /^[0-9]/.test(v.name);
      }
      if (letter !== 'ALL') {
        return v.name.toUpperCase().startsWith(letter);
      }
      return true;
    });
  }, [search, letter, categoryFilter, featuredOnly]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium">Производители</span>
      </nav>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Производители ({VENDORS.length})
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-[70ch]">
          Справочник брендов, очищенный от технических артефактов и дубликатов. Выберите
          производителя, чтобы перейти к позициям в каталоге или оформить запрос под заказ.
        </p>
      </div>

      {/* Controls */}
      <div className="bg-white border border-[#DDE2EC] rounded-md p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative flex items-center">
            <Search className="w-4 h-4 text-[#64748B] pointer-events-none absolute left-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Найти производителя или специализацию"
              aria-label="Поиск производителя"
              className="w-full h-10 pl-9 pr-3 text-sm bg-[#F6F7FA] border border-[#C4CCDC] rounded focus:bg-white focus:border-[#102A83] focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Фильтр по направлению"
              className="w-full h-10 px-3 text-sm border border-[#C4CCDC] rounded bg-white text-[#0F172A] focus:border-[#102A83] focus:outline-none"
            >
              <option value="">Все направления</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.shortName}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex items-center">
            <label className="inline-flex items-center gap-2 text-sm text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={featuredOnly}
                onChange={(e) => setFeaturedOnly(e.target.checked)}
                className="w-4 h-4 rounded accent-[#102A83]"
              />
              Ключевые партнёры
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {ALPHABET.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLetter(l)}
              className={`min-w-[28px] h-7 px-1.5 rounded text-xs font-mono cursor-pointer transition-colors ${
                letter === l
                  ? 'bg-[#102A83] text-white font-semibold'
                  : 'bg-[#F6F7FA] text-[#334155] border border-[#DDE2EC] hover:border-[#102A83]'
              }`}
            >
              {l === 'ALL' ? 'Все' : l}
            </button>
          ))}
        </div>
      </div>

      {/* Vendor Grid */}
      {filteredVendors.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {filteredVendors.map((vendor) => {
            const count = productCountByVendor.get(vendor.name.toLowerCase()) ?? 0;
            return (
              <Link
                key={vendor.slug}
                to={`/catalog?vendor=${encodeURIComponent(vendor.name)}`}
                className={`bg-white border rounded-md p-3.5 transition-colors hover:border-[#102A83] flex flex-col justify-between gap-2 ${
                  vendor.featured ? 'border-[#102A83]/35' : 'border-[#DDE2EC]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0F172A] break-words">
                      {vendor.name}
                    </span>
                    {count > 0 && (
                      <span className="shrink-0 font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#EEF2FB] text-[#102A83] tabular-nums">
                        {count}
                      </span>
                    )}
                  </div>
                  {vendor.specialization && (
                    <p className="text-xs text-[#475569] mt-1 leading-snug">
                      {vendor.specialization}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                  <span className="truncate">
                    {vendor.country ??
                      vendor.categorySlugs
                        .map((s) => CATEGORIES.find((c) => c.slug === s)?.shortName)
                        .filter(Boolean)
                        .slice(0, 1)
                        .join(', ')}
                  </span>
                  <span className="text-[#102A83] shrink-0">
                    {count > 0 ? 'В каталог' : 'Под заказ'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#DDE2EC] rounded-md p-6 text-sm text-[#475569]">
          Производители по заданным параметрам не найдены.{' '}
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setLetter('ALL');
              setCategoryFilter('');
              setFeaturedOnly(false);
            }}
            className="text-[#102A83] font-medium hover:underline cursor-pointer"
          >
            Сбросить фильтры
          </button>
        </div>
      )}
    </div>
  );
}

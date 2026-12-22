import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Filter, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { CATEGORIES, getCategoryBySlug } from '../data/categories';
import { useContent } from '../context/ContentContext';
import { matchesProductQuery, pluralize } from '../utils/search';
import { usePageMeta } from '../hooks/usePageMeta';
import { useRfq } from '../context/RfqContext';
import { ProductMobileCard, ProductTableRow } from '../components/ProductRowCard';
import { ProductQuickViewDrawer } from '../components/ProductQuickViewDrawer';
import { GlobalLiveSearchSection } from '../components/GlobalLiveSearchSection';
import type { Product } from '../types/catalog';

type SortMode = 'stock' | 'part' | 'vendor';

export function CatalogPage() {
  const { products: PRODUCTS, vendors: VENDORS } = useContent();
  const { categorySlug } = useParams<{ categorySlug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addCustomPart, openDrawer } = useRfq();

  const activeCategory = categorySlug ? getCategoryBySlug(categorySlug) : undefined;
  const query = searchParams.get('q') ?? '';
  const activeVendor = searchParams.get('vendor') ?? '';
  const activeSub = searchParams.get('sub') ?? '';
  const stockOnly = searchParams.get('stock') === 'in_stock';

  const [sortMode, setSortMode] = useState<SortMode>('stock');
  const [vendorSearch, setVendorSearch] = useState('');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [localQuery, setLocalQuery] = useState(query);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  usePageMeta(
    activeCategory
      ? `${activeCategory.name} — Каталог ООО «Компотрейд»`
      : 'Каталог электронных компонентов — ООО «Компотрейд»',
    activeCategory
      ? activeCategory.description
      : 'Каталог электронных компонентов, радаров Continental, электроприводов BRUSA, модулей Quectel и ИБИ LORD с поиском по артикулу и производителю.'
  );

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next);
  };

  const resetAllFilters = () => {
    setLocalQuery('');
    navigate('/catalog');
  };

  const filteredProducts = useMemo(() => {
    return PRODUCTS.filter((p) => {
      if (categorySlug && p.categorySlug !== categorySlug) return false;
      if (activeSub && p.subcategorySlug !== activeSub) return false;
      if (activeVendor && p.vendorName.toLowerCase() !== activeVendor.toLowerCase()) return false;
      if (stockOnly && p.availabilityType !== 'in_stock') return false;
      if (query && !matchesProductQuery(p, query)) return false;
      return true;
    }).sort((a, b) => {
      if (sortMode === 'part') return a.partNumber.localeCompare(b.partNumber);
      if (sortMode === 'vendor') return a.vendorName.localeCompare(b.vendorName);
      if (a.availabilityType !== b.availabilityType) {
        return a.availabilityType === 'in_stock' ? -1 : 1;
      }
      return (b.stockCount ?? 0) - (a.stockCount ?? 0);
    });
  }, [categorySlug, activeSub, activeVendor, stockOnly, query, sortMode]);

  const availableVendors = useMemo(() => {
    const names = new Set<string>();
    PRODUCTS.forEach((p) => {
      if (!categorySlug || p.categorySlug === categorySlug) {
        names.add(p.vendorName);
      }
    });
    if (activeVendor) names.add(activeVendor);
    return Array.from(names)
      .filter((name) => name.toLowerCase().includes(vendorSearch.trim().toLowerCase()))
      .sort((a, b) => a.localeCompare(b));
  }, [categorySlug, activeVendor, vendorSearch]);

  const matchedDirectoryVendor = useMemo(() => {
    if (!activeVendor) return undefined;
    return VENDORS.find((v) => v.name.toLowerCase() === activeVendor.toLowerCase());
  }, [activeVendor]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam('q', localQuery.trim() || null);
  };

  const hasActiveFilters = Boolean(categorySlug || activeSub || activeVendor || stockOnly || query);

  const renderFilterSidebar = () => (
    <div className="space-y-5">
      {/* Categories */}
      <div>
        <h3 className="text-xs font-semibold text-[#475569] mb-2">Разделы каталога</h3>
        <ul className="space-y-0.5 text-sm">
          <li>
            <Link
              to="/catalog"
              onClick={() => setIsMobileFilterOpen(false)}
              className={`block px-2.5 py-1.5 rounded ${
                !categorySlug
                  ? 'bg-[#EEF2FB] text-[#102A83] font-medium'
                  : 'text-[#0F172A] hover:bg-[#F1F5F9]'
              }`}
            >
              Все разделы
            </Link>
          </li>
          {CATEGORIES.map((cat) => {
            const isActive = cat.slug === categorySlug;
            return (
              <li key={cat.slug}>
                <Link
                  to={`/catalog/${cat.slug}`}
                  onClick={() => setIsMobileFilterOpen(false)}
                  className={`block px-2.5 py-1.5 rounded ${
                    isActive
                      ? 'bg-[#EEF2FB] text-[#102A83] font-medium'
                      : 'text-[#0F172A] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {cat.shortName}
                </Link>
                {isActive && (
                  <ul className="mt-1 ml-3 pl-2.5 border-l border-[#DDE2EC] space-y-0.5">
                    {cat.subcategories.map((sub) => (
                      <li key={sub.slug}>
                        <button
                          type="button"
                          onClick={() => {
                            updateParam('sub', activeSub === sub.slug ? null : sub.slug);
                            setIsMobileFilterOpen(false);
                          }}
                          className={`w-full text-left px-2 py-1 rounded text-xs cursor-pointer ${
                            activeSub === sub.slug
                              ? 'bg-[#102A83] text-white font-medium'
                              : 'text-[#475569] hover:text-[#102A83] hover:bg-[#F6F7FA]'
                          }`}
                        >
                          {sub.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Availability */}
      <div className="pt-4 border-t border-[#DDE2EC]">
        <h3 className="text-xs font-semibold text-[#475569] mb-2">Наличие</h3>
        <label className="flex items-center gap-2 text-sm text-[#0F172A] cursor-pointer">
          <input
            type="checkbox"
            checked={stockOnly}
            onChange={(e) => updateParam('stock', e.target.checked ? 'in_stock' : null)}
            className="w-4 h-4 rounded border-[#C4CCDC] accent-[#102A83]"
          />
          Только в наличии на складе
        </label>
      </div>

      {/* Vendor filter */}
      <div className="pt-4 border-t border-[#DDE2EC]">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-[#475569]">Производитель</h3>
          {activeVendor && (
            <button
              type="button"
              onClick={() => updateParam('vendor', null)}
              className="text-[11px] text-[#102A83] hover:underline cursor-pointer"
            >
              Сбросить
            </button>
          )}
        </div>
        <input
          type="text"
          value={vendorSearch}
          onChange={(e) => setVendorSearch(e.target.value)}
          placeholder="Фильтр по бренду"
          className="w-full h-8 px-2.5 mb-2 text-xs border border-[#C4CCDC] rounded bg-[#F6F7FA] focus:bg-white focus:border-[#102A83] focus:outline-none"
        />
        <ul className="max-h-56 overflow-y-auto eng-scroll space-y-0.5 text-xs">
          {availableVendors.map((name) => {
            const isSelected = activeVendor.toLowerCase() === name.toLowerCase();
            return (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => {
                    updateParam('vendor', isSelected ? null : name);
                    setIsMobileFilterOpen(false);
                  }}
                  className={`w-full text-left px-2 py-1.5 rounded cursor-pointer truncate ${
                    isSelected
                      ? 'bg-[#EEF2FB] text-[#102A83] font-semibold'
                      : 'text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {name}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
      {/* Breadcrumbs */}
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] mb-4 flex flex-wrap items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        {activeCategory ? (
          <>
            <Link to="/catalog" className="hover:text-[#102A83]">Каталог</Link>
            <span>/</span>
            <span className="text-[#0F172A] font-medium">{activeCategory.shortName}</span>
          </>
        ) : (
          <span className="text-[#0F172A] font-medium">Каталог</span>
        )}
      </nav>

      {/* Page heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
            {activeCategory ? activeCategory.name : 'Каталог электронных компонентов'}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-[70ch]">
            {activeCategory
              ? activeCategory.description
              : 'Поиск по артикулу, названию, характеристикам и производителю. Полный ассортимент под заказ — через запрос КП или загрузку спецификации.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsMobileFilterOpen(true)}
          className="lg:hidden h-10 px-4 rounded-md border border-[#C4CCDC] bg-white text-sm font-medium text-[#0F172A] inline-flex items-center justify-center gap-2 self-start cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#102A83]" />
          Фильтры и разделы
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop filter sidebar */}
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-[#DDE2EC] rounded-md p-4 sticky top-[132px]">
          {renderFilterSidebar()}
        </aside>

        {/* Results column */}
        <div className="lg:col-span-9 space-y-4">
          {/* Toolbar */}
          <div className="bg-white border border-[#DDE2EC] rounded-md p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 text-[#64748B] pointer-events-none absolute left-3" />
              <input
                type="search"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="Уточнить по артикулу, параметру или бренду"
                className="w-full h-9 pl-9 pr-20 text-sm bg-[#F6F7FA] border border-[#DDE2EC] rounded focus:bg-white focus:border-[#102A83] focus:outline-none"
              />
              <button
                type="submit"
                className="absolute right-1 h-7 px-2.5 rounded text-xs font-medium bg-[#102A83] text-white cursor-pointer"
              >
                Найти
              </button>
            </form>

            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
              <span className="text-xs text-[#475569] tabular-nums whitespace-nowrap">
                {filteredProducts.length}{' '}
                {pluralize(filteredProducts.length, 'позиция', 'позиции', 'позиций')}
              </span>
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Сортировка"
                className="h-9 px-2.5 text-xs border border-[#C4CCDC] rounded bg-white text-[#0F172A] focus:border-[#102A83] focus:outline-none"
              >
                <option value="stock">Сначала в наличии</option>
                <option value="part">По артикулу (A–Z)</option>
                <option value="vendor">По производителю</option>
              </select>
            </div>
          </div>

          {/* Active filter chips */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Filter className="w-3.5 h-3.5 text-[#64748B]" />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalQuery('');
                    updateParam('q', null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EEF2FB] text-[#102A83] border border-[#102A83]/20 cursor-pointer"
                >
                  Поиск: {query} <X className="w-3 h-3" />
                </button>
              )}
              {activeVendor && (
                <button
                  type="button"
                  onClick={() => updateParam('vendor', null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EEF2FB] text-[#102A83] border border-[#102A83]/20 cursor-pointer"
                >
                  Бренд: {activeVendor} <X className="w-3 h-3" />
                </button>
              )}
              {activeSub && activeCategory && (
                <button
                  type="button"
                  onClick={() => updateParam('sub', null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EEF2FB] text-[#102A83] border border-[#102A83]/20 cursor-pointer"
                >
                  {activeCategory.subcategories.find((s) => s.slug === activeSub)?.name ?? activeSub}
                  <X className="w-3 h-3" />
                </button>
              )}
              {stockOnly && (
                <button
                  type="button"
                  onClick={() => updateParam('stock', null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer"
                >
                  В наличии <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-[#475569] hover:text-[#102A83] underline ml-1 cursor-pointer"
              >
                Сбросить все
              </button>
            </div>
          )}

          {/* Live search across connected global warehouses */}
          {query && <GlobalLiveSearchSection query={query} />}

          {/* Results or actionable empty state */}
          {filteredProducts.length > 0 ? (
            <>
              <div className="hidden md:block bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F1F4F9] border-b border-[#DDE2EC] text-xs font-semibold text-[#475569]">
                        <th className="py-2.5 pl-4 pr-3">Артикул / Бренд</th>
                        <th className="py-2.5 px-3">Наименование и параметры</th>
                        <th className="py-2.5 px-3">Доступность</th>
                        <th className="py-2.5 px-3">Документ</th>
                        <th className="py-2.5 pl-3 pr-4 text-right">Запрос КП</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((product) => (
                        <ProductTableRow
                          key={product.slug}
                          product={product}
                          onQuickView={setQuickViewProduct}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="md:hidden grid grid-cols-1 gap-3">
                {filteredProducts.map((product) => (
                  <ProductMobileCard
                    key={product.slug}
                    product={product}
                    categoryName={CATEGORIES.find((c) => c.slug === product.categorySlug)?.shortName}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>

              <div className="p-4 rounded-md bg-[#EEF2FB]/60 border border-[#DDE2EC] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm">
                <p className="text-[#334155]">
                  На сайте показана витрина ключевых позиций. Остальная номенклатура{' '}
                  {activeVendor ? `бренда ${activeVendor} ` : ''}поставляется под заказ по артикулу
                  или спецификации.
                </p>
                <Link
                  to="/quick-order"
                  className="shrink-0 h-9 px-3.5 rounded bg-white border border-[#102A83] text-[#102A83] text-xs font-semibold inline-flex items-center hover:bg-[#102A83] hover:text-white transition-colors"
                >
                  Заказ по списку
                </Link>
              </div>
            </>
          ) : (
            <div className="bg-white border border-[#DDE2EC] rounded-md p-6 sm:p-8 space-y-4">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                В витрине каталога нет точного совпадения
              </h2>
              <p className="text-sm text-[#475569] max-w-[60ch]">
                {matchedDirectoryVendor
                  ? `Производитель ${matchedDirectoryVendor.name} входит в каталог поставок ООО «Компотрейд» под заказ. Отправьте нужный артикул — мы проверим наличие у партнёров и сроки поставки.`
                  : 'Мы поставляем более 165 брендов электронных компонентов под заказ. Добавьте искомый артикул в запрос КП, и отдел продаж подберёт позицию или аналог.'}
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                {(query || activeVendor) && (
                  <button
                    type="button"
                    onClick={() => {
                      addCustomPart(
                        query || `Позиция ${activeVendor}`,
                        1,
                        activeVendor || 'Под заказ',
                        matchedDirectoryVendor
                          ? `Запрос по производителю ${matchedDirectoryVendor.name}`
                          : 'Запрос по артикулу'
                      );
                      openDrawer();
                    }}
                    className="h-10 px-4 rounded-md bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Добавить «{query || activeVendor}» в запрос КП
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="h-10 px-4 rounded-md border border-[#C4CCDC] text-sm font-medium text-[#0F172A] hover:bg-[#F6F7FA] cursor-pointer"
                >
                  Сбросить фильтры и вернуться в каталог
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {isMobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/45"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div className="relative w-80 max-w-[85vw] bg-white h-full shadow-xl flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#DDE2EC]">
              <span className="text-sm font-semibold text-[#0F172A]">Разделы и фильтры</span>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                aria-label="Закрыть фильтры"
                className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-[#F6F7FA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 eng-scroll">{renderFilterSidebar()}</div>
          </div>
        </div>
      )}
      {/* Product quick-view drawer */}
      <ProductQuickViewDrawer
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </div>
  );
}

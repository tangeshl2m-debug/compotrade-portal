import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  Search,
  Building2,
  ClipboardCheck,
  Truck,
} from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { useContent } from '../context/ContentContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { CategoryIcon } from '../components/CategoryIcon';
import { ProductMobileCard, ProductTableRow } from '../components/ProductRowCard';

const EXAMPLE_SEARCHES = ['ARS408-21', 'DMC544', 'Continental', 'Quectel', 'Vishay', '3DM-GX5-10'];

export function HomePage() {
  const { company: COMPANY, products: PRODUCTS, news: NEWS_ITEMS, vendors: VENDORS, getFeaturedProducts } = useContent();
  const DISTRIBUTION_PARTNERS = VENDORS.filter((v) => v.featured);
  usePageMeta(
    'ООО «Компотрейд» — Поставка электронных компонентов, радаров и электроприводов',
    'B2B-поставки электронных компонентов, автомобильных радаров Continental, электроприводов BRUSA 400 В, модулей GPS/ГЛОНАСС Quectel, ИБИ LORD и оптики Lano Photonics. Екатеринбург, доставка по России.'
  );

  const navigate = useNavigate();
  const [heroQuery, setHeroQuery] = useState('');
  const featuredProducts = getFeaturedProducts().slice(0, 8);
  const latestNews = NEWS_ITEMS.slice(0, 3);
  const spotlightCategories = CATEGORIES.slice(0, 4);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = heroQuery.trim();
    if (trimmed) {
      navigate(`/catalog?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/catalog');
    }
  };

  return (
    <div className="bg-[#F6F7FA]">
      {/* Hero section — engineering blueprint grid */}
      <section className="blueprint-grid border-b border-[#DDE2EC]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left column: headline, search, primary actions */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-4">
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#0F172A] tracking-tight leading-[1.15]">
                  Электронные компоненты и инженерные решения для предприятий
                </h1>
                <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-[62ch]">
                  Комплектуем серийное производство и R&amp;D-проекты с {COMPANY.foundedYear} года:
                  радарные датчики, высоковольтные электроприводы, модули навигации, пассивная база и
                  промышленная оптика. Поставка по России с НДС.
                </p>
              </div>

              {/* Hero search box */}
              <div className="bg-white border border-[#C4CCDC] rounded-md p-2 sm:p-2.5 max-w-[640px]">
                <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 flex items-center">
                    <Search className="w-4 h-4 text-[#64748B] pointer-events-none absolute left-3" />
                    <input
                      type="search"
                      value={heroQuery}
                      onChange={(e) => setHeroQuery(e.target.value)}
                      placeholder="Введите артикул, часть партномера или бренд"
                      aria-label="Быстрый поиск по каталогу"
                      className="w-full h-11 pl-10 pr-3 text-sm bg-[#F6F7FA] border border-[#DDE2EC] rounded text-[#0F172A] placeholder:text-[#64748B] focus:bg-white focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-5 rounded bg-[#102A83] hover:bg-[#0B1E61] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Найти в каталоге
                  </button>
                </form>
                <div className="mt-2.5 px-1 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-[#64748B] mr-1">Часто ищут:</span>
                  {EXAMPLE_SEARCHES.map((term) => (
                    <Link
                      key={term}
                      to={`/catalog?q=${encodeURIComponent(term)}`}
                      className="font-mono px-2 py-0.5 rounded bg-[#F1F5F9] text-[#102A83] border border-[#DDE2EC] hover:border-[#102A83] hover:bg-[#EEF2FB]"
                    >
                      {term}
                    </Link>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/quick-order"
                  className="h-11 px-5 rounded-md bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Заказ по списку артикулов
                </Link>
                <Link
                  to="/catalog"
                  className="h-11 px-5 rounded-md bg-white border border-[#C4CCDC] hover:border-[#102A83] text-[#0F172A] hover:text-[#102A83] text-sm font-medium inline-flex items-center transition-colors"
                >
                  Открыть каталог
                </Link>
              </div>
            </div>

            {/* Right column: compact engineering spec index */}
            <aside className="lg:col-span-5 bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
              <div className="px-4 py-3 bg-[#F1F4F9] border-b border-[#DDE2EC] flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#0F172A]">Ключевые направления</span>
                <span className="font-mono text-xs text-[#475569] tabular-nums">
                  {VENDORS.length}+ брендов
                </span>
              </div>
              <ul className="divide-y divide-[#EEF1F6]">
                {spotlightCategories.map((cat) => (
                  <li key={cat.slug}>
                    <Link
                      to={`/catalog/${cat.slug}`}
                      className="flex items-start gap-3.5 px-4 py-3.5 hover:bg-[#F8FAFC] transition-colors group"
                    >
                      <div className="w-9 h-9 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0 mt-0.5">
                        <CategoryIcon icon={cat.icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#0F172A] group-hover:text-[#102A83]">
                            {cat.shortName}
                          </span>
                          <span className="font-mono text-[11px] text-[#475569] bg-[#F1F5F9] px-1.5 py-0.5 rounded shrink-0">
                            {cat.highlightSpec}
                          </span>
                        </div>
                        <p className="text-xs text-[#475569] mt-1 line-clamp-2">
                          {cat.subcategories.map((s) => s.name).join(', ')}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#DDE2EC] flex items-center justify-between text-xs text-[#475569]">
                <span>Екатеринбург, работа по РФ</span>
                <Link to="/contacts" className="font-medium text-[#102A83] hover:underline">
                  Связаться с отделом продаж
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Catalog Pillars Grid */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Каталог продукции</h2>
            <p className="text-sm text-[#475569] mt-1">
              Структурированные разделы без непрофильных позиций и дубликатов
            </p>
          </div>
          <Link to="/catalog" className="text-sm font-medium text-[#102A83] hover:underline whitespace-nowrap">
            Смотреть все позиции ({PRODUCTS.length})
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATEGORIES.map((cat) => {
            const count = PRODUCTS.filter((p) => p.categorySlug === cat.slug).length;
            return (
              <div
                key={cat.slug}
                className="bg-white border border-[#DDE2EC] rounded-md p-5 flex flex-col justify-between hover:border-[#102A83]/50 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-10 h-10 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
                      <CategoryIcon icon={cat.icon} className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs text-[#64748B] tabular-nums">
                      {count} поз. в витрине
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#0F172A] leading-snug">
                    <Link to={`/catalog/${cat.slug}`} className="hover:text-[#102A83]">
                      {cat.name}
                    </Link>
                  </h3>
                  <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                    {cat.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {cat.subcategories.slice(0, 4).map((sub) => (
                      <Link
                        key={sub.slug}
                        to={`/catalog/${cat.slug}?sub=${sub.slug}`}
                        className="text-xs px-2 py-0.5 rounded bg-[#F6F7FA] border border-[#DDE2EC] text-[#334155] hover:border-[#102A83] hover:text-[#102A83]"
                      >
                        {sub.name}
                      </Link>
                    ))}
                    {cat.subcategories.length > 4 && (
                      <span className="text-xs px-1.5 py-0.5 text-[#64748B]">
                        +{cat.subcategories.length - 4}
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[#EEF1F6]">
                  <Link
                    to={`/catalog/${cat.slug}`}
                    className="text-sm font-medium text-[#102A83] hover:underline"
                  >
                    Перейти в раздел
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Engineering Table */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Востребованные позиции</h2>
            <p className="text-sm text-[#475569] mt-1">
              Добавьте нужные артикулы в общий запрос КП с указанием количества
            </p>
          </div>
          <Link
            to="/catalog?stock=in_stock"
            className="text-sm font-medium text-[#102A83] hover:underline whitespace-nowrap"
          >
            Показать позиции в наличии
          </Link>
        </div>

        {/* Desktop table */}
        <div className="hidden lg:block bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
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
                {featuredProducts.map((product) => (
                  <ProductTableRow key={product.slug} product={product} />
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile/tablet cards */}
        <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3">
          {featuredProducts.map((product) => (
            <ProductMobileCard
              key={product.slug}
              product={product}
              categoryName={CATEGORIES.find((c) => c.slug === product.categorySlug)?.shortName}
            />
          ))}
        </div>
      </section>

      {/* BOM Workflow Band */}
      <section className="bg-white border-y border-[#DDE2EC]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-2xl font-bold text-[#0F172A]">
                Заказ по списку артикулов
              </h2>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                Не нужно отправлять заявку на каждый компонент отдельно. Вставьте список
                партномеров и количеств — мы подготовим единое коммерческое предложение с
                актуальными сроками и подберём аналоги для снятых с производства позиций.
              </p>
              <div className="pt-2">
                <Link
                  to="/quick-order"
                  className="h-10 px-5 rounded-md bg-[#102A83] hover:bg-[#0B1E61] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Перейти к заказу по списку
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-md bg-[#F6F7FA] border border-[#DDE2EC]">
                <div className="w-8 h-8 rounded bg-[#102A83] text-white text-xs font-mono font-semibold flex items-center justify-center mb-3">
                  1
                </div>
                <Building2 className="w-4 h-4 text-[#102A83] mb-1.5" />
                <h3 className="text-sm font-semibold text-[#0F172A]">Передайте список</h3>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                  Вставьте строки вида «артикул; количество» прямо на сайте или отправьте на почту.
                </p>
              </div>
              <div className="p-4 rounded-md bg-[#F6F7FA] border border-[#DDE2EC]">
                <div className="w-8 h-8 rounded bg-[#102A83] text-white text-xs font-mono font-semibold flex items-center justify-center mb-3">
                  2
                </div>
                <ClipboardCheck className="w-4 h-4 text-[#102A83] mb-1.5" />
                <h3 className="text-sm font-semibold text-[#0F172A]">Расчёт и аналоги</h3>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                  Проверим складские остатки, сроки поставки под заказ и доступные замены.
                </p>
              </div>
              <div className="p-4 rounded-md bg-[#F6F7FA] border border-[#DDE2EC]">
                <div className="w-8 h-8 rounded bg-[#102A83] text-white text-xs font-mono font-semibold flex items-center justify-center mb-3">
                  3
                </div>
                <Truck className="w-4 h-4 text-[#102A83] mb-1.5" />
                <h3 className="text-sm font-semibold text-[#0F172A]">Счёт и отгрузка</h3>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                  Работаем с юрлицами по безналичному расчёту с НДС. Доставка по всей России.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* B2B Conditions Strip */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-12">
        <div className="bg-white border border-[#DDE2EC] rounded-md p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <div className="text-sm font-semibold text-[#0F172A]">Работа с юрлицами и НДС</div>
            <p className="text-xs text-[#475569] mt-1 leading-relaxed">
              Безналичный расчёт, УПД, ТОРГ-12, счёт-фактура и обмен документами по ЭДО.
            </p>
          </div>
          <div>
            <div className="text-sm font-semibold text-[#0F172A]">Доставка по всей России</div>
            <p className="text-xs text-[#475569] mt-1 leading-relaxed">
              Отгрузка со склада в Екатеринбурге за 1–2 дня через Деловые Линии, СДЭК, ПЭК.
            </p>
          </div>
          <div>
            <div className="text-sm font-semibold text-[#0F172A]">ESD-упаковка</div>
            <p className="text-xs text-[#475569] mt-1 leading-relaxed">
              Бережная антистатическая упаковка чувствительных микросхем и модулей.
            </p>
          </div>
          <div className="flex flex-col justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">Подбор аналогов</div>
              <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                Предложим доступные замены для снятых с производства позиций.
              </p>
            </div>
            <Link to="/delivery" className="text-xs font-semibold text-[#102A83] hover:underline">
              Подробнее об оплате и доставке
            </Link>
          </div>
        </div>
      </section>

      {/* Manufacturers Strip */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Производители и партнёры</h2>
            <p className="text-sm text-[#475569] mt-1">
              Каждый бренд ведёт на отфильтрованный раздел каталога или быстрый запрос под заказ
            </p>
          </div>
          <Link to="/vendors" className="text-sm font-medium text-[#102A83] hover:underline whitespace-nowrap">
            Все производители ({VENDORS.length})
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
          {DISTRIBUTION_PARTNERS.slice(0, 20).map((vendor) => (
            <Link
              key={vendor.slug}
              to={`/catalog?vendor=${encodeURIComponent(vendor.name)}`}
              className="bg-white border border-[#DDE2EC] rounded-md px-3.5 py-3 hover:border-[#102A83] hover:bg-[#EEF2FB]/50 transition-colors flex flex-col justify-between"
            >
              <span className="text-sm font-semibold text-[#0F172A] truncate">{vendor.name}</span>
              <span className="text-[11px] text-[#64748B] mt-0.5 truncate">
                {vendor.country ?? 'Компоненты'}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent News (strictly chronological) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Новости и новинки поставок</h2>
            <p className="text-sm text-[#475569] mt-1">
              Актуальные линейки и поступления в хронологическом порядке
            </p>
          </div>
          <Link to="/news" className="text-sm font-medium text-[#102A83] hover:underline whitespace-nowrap">
            Все новости
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {latestNews.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-[#DDE2EC] rounded-md p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                  <time dateTime={item.date} className="tabular-nums">
                    {item.displayDate}
                  </time>
                  <span className="px-2 py-0.5 rounded bg-[#EEF2FB] text-[#102A83] font-medium">
                    {item.tag}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-[#0F172A] leading-snug">
                  <Link to="/news" className="hover:text-[#102A83]">
                    {item.title}
                  </Link>
                </h3>
                <p className="mt-2 text-sm text-[#475569] leading-relaxed">{item.summary}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#EEF1F6] flex items-center justify-between text-xs">
                <Link to="/news" className="font-medium text-[#102A83] hover:underline">
                  Подробнее
                </Link>
                {item.relatedVendor && (
                  <Link
                    to={`/catalog?vendor=${encodeURIComponent(item.relatedVendor)}`}
                    className="text-[#475569] hover:text-[#102A83]"
                  >
                    {item.relatedVendor}
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

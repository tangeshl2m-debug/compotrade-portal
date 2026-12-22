import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  Mail,
  MapPin,
  Menu,
  Phone,
  Search,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useContent } from '../context/ContentContext';
import { useRfq } from '../context/RfqContext';
import { getSearchSuggestions } from '../utils/search';
import { formatRateRu, useCbrRates } from '../hooks/useCbrRates';

const NAV_LINKS = [
  { to: '/catalog', label: 'Каталог' },
  { to: '/vendors', label: 'Производители' },
  { to: '/quick-order', label: 'Заказ по списку' },
  { to: '/compare', label: 'Сравнение' },
  { to: '/delivery', label: 'Оплата и доставка' },
  { to: '/news', label: 'Новости' },
  { to: '/about', label: 'О компании' },
  { to: '/contacts', label: 'Контакты' },
];

export function Header() {
  const { company: COMPANY, products, vendors } = useContent();
  const { totalCount, openDrawer } = useRfq();
  const cbrRates = useCbrRates();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const suggestions = getSearchSuggestions(query, products, vendors);
  const hasSuggestions =
    suggestions.products.length > 0 ||
    suggestions.vendors.length > 0 ||
    suggestions.categories.length > 0;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setIsSearchFocused(false);
    setIsMobileMenuOpen(false);
    if (trimmed) {
      navigate(`/catalog?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/catalog');
    }
  };

  const handleResultClick = () => {
    setIsSearchFocused(false);
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#DDE2EC]">
      {/* Top utility bar — desktop */}
      <div className="hidden lg:block bg-[#F1F4F9] border-b border-[#DDE2EC] text-xs text-[#475569]">
        <div className="max-w-[1280px] mx-auto px-6 h-8 flex items-center justify-between gap-4 overflow-hidden">
          <div className="flex items-center gap-4 min-w-0">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#102A83] shrink-0" />
              <span className="truncate">{COMPANY.addressShort}</span>
            </span>
            <span className="hidden xl:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Clock className="w-3.5 h-3.5 text-[#102A83]" />
              {COMPANY.workingHours}
            </span>
            {cbrRates && (
              <a
                href="https://www.cbr.ru/currency_base/daily/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden xl:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white border border-[#DDE2EC] hover:border-[#102A83] text-[11px] font-mono text-[#334155] tabular-nums whitespace-nowrap shrink-0 transition-colors"
                title={`Официальный курс ЦБ РФ${cbrRates.dateLabel ? ` на ${cbrRates.dateLabel}` : ''} (источник: cbr.ru)`}
              >
                <span className="font-sans text-[#64748B]">ЦБ РФ:</span>
                <span>$ {formatRateRu(cbrRates.usd)}</span>
                <span className="text-[#CBD5E1]">·</span>
                <span>€ {formatRateRu(cbrRates.eur)}</span>
              </a>
            )}
          </div>
          <div className="flex items-center gap-4 shrink-0">
            {COMPANY.phones.map((phone) => (
              <a
                key={phone.href}
                href={phone.href}
                title={phone.label}
                className="inline-flex items-center gap-1.5 font-medium text-[#0F172A] hover:text-[#102A83] whitespace-nowrap tabular-nums"
              >
                <Phone className="w-3.5 h-3.5 text-[#102A83]" />
                <span>{phone.display}</span>
              </a>
            ))}
            <a
              href={`mailto:${COMPANY.email}`}
              className="inline-flex items-center gap-1.5 text-[#102A83] hover:underline whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              {COMPANY.email}
            </a>
          </div>
        </div>
      </div>

      {/* Main header row */}
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-5">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Открыть меню навигации"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 shrink-0 rounded border border-[#DDE2EC] text-[#0F172A] hover:bg-[#F6F7FA] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link to="/" className="block min-w-0 shrink" aria-label="Компотрейд — на главную">
            <BrandLogo variant="color" className="h-[22px] sm:h-7 lg:h-8 w-auto max-w-full" />
          </Link>
        </div>

        {/* Desktop live search */}
        <div ref={searchContainerRef} className="hidden lg:block relative flex-1 max-w-[460px]">
          <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
            <Search className="w-4 h-4 text-[#64748B] pointer-events-none absolute left-3" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIsSearchFocused(true);
              }}
              onFocus={() => setIsSearchFocused(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setIsSearchFocused(false);
              }}
              placeholder="Артикул, название или производитель"
              aria-label="Поиск по каталогу"
              className="w-full h-10 pl-9 pr-20 text-sm bg-[#F6F7FA] border border-[#C4CCDC] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:bg-white focus:border-[#102A83] focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1 h-8 px-3 rounded text-xs font-medium bg-[#102A83] text-white hover:bg-[#0B1E61] cursor-pointer"
            >
              Найти
            </button>
          </form>

          {isSearchFocused && query.trim().length >= 2 && (
            <div className="absolute left-0 right-0 top-[calc(100%+6px)] bg-white border border-[#C4CCDC] rounded-md shadow-lg overflow-hidden z-50">
              {hasSuggestions ? (
                <div className="divide-y divide-[#EEF1F6] max-h-[420px] overflow-y-auto eng-scroll">
                  {suggestions.products.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[11px] font-medium text-[#64748B]">
                        Позиции каталога
                      </div>
                      {suggestions.products.map((p) => (
                        <Link
                          key={p.slug}
                          to={`/product/${p.slug}`}
                          onClick={handleResultClick}
                          className="flex items-center justify-between gap-3 px-2 py-2 rounded hover:bg-[#EEF2FB]"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-semibold text-[#102A83] truncate">
                              {p.partNumber}
                            </div>
                            <div className="text-xs text-[#0F172A] truncate">{p.title}</div>
                          </div>
                          <span className="text-[11px] text-[#475569] shrink-0">
                            {p.vendorName}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {suggestions.vendors.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[11px] font-medium text-[#64748B]">
                        Производители
                      </div>
                      <div className="flex flex-wrap gap-1.5 px-2 pb-1">
                        {suggestions.vendors.map((v) => (
                          <Link
                            key={v.slug}
                            to={`/catalog?vendor=${encodeURIComponent(v.name)}`}
                            onClick={handleResultClick}
                            className="text-xs px-2.5 py-1 rounded border border-[#DDE2EC] bg-[#F6F7FA] text-[#0F172A] hover:border-[#102A83] hover:text-[#102A83]"
                          >
                            {v.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {suggestions.categories.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[11px] font-medium text-[#64748B]">
                        Разделы
                      </div>
                      {suggestions.categories.map((c) => (
                        <Link
                          key={c.slug}
                          to={`/catalog/${c.slug}`}
                          onClick={handleResultClick}
                          className="block px-2 py-1.5 rounded text-xs font-medium text-[#0F172A] hover:bg-[#EEF2FB] hover:text-[#102A83]"
                        >
                          {c.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 text-sm">
                  <p className="text-[#475569]">
                    Прямых совпадений по «<span className="font-mono text-[#0F172A]">{query.trim()}</span>» в базовом каталоге нет.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSearchFocused(false);
                      navigate(`/catalog?q=${encodeURIComponent(query.trim())}`);
                    }}
                    className="mt-2 text-xs font-medium text-[#102A83] hover:underline cursor-pointer"
                  >
                    Открыть поиск и запросить позицию под заказ
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RFQ button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openDrawer}
            className="inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-md text-sm font-medium bg-[#D97706] text-white hover:bg-[#B45309] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Запрос КП</span>
            <span
              className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded text-xs font-mono font-semibold tabular-nums bg-white text-[#92400E]"
              aria-label={`Позиций в запросе КП: ${totalCount}`}
            >
              {totalCount}
            </span>
          </button>
        </div>
      </div>

      {/* Desktop navigation bar */}
      <nav
        aria-label="Основная навигация"
        className="hidden lg:block border-t border-[#EEF1F6] bg-white"
      >
        <div className="max-w-[1280px] mx-auto px-6 h-11 flex items-center gap-1">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `px-3.5 h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-[#102A83] text-[#102A83]'
                    : 'border-transparent text-[#334155] hover:text-[#102A83] hover:border-[#C4CCDC]'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Mobile / tablet search strip */}
      <div className="lg:hidden px-3 sm:px-6 pb-3 pt-1 border-t border-[#F1F5F9]">
        <form onSubmit={handleSubmit} role="search" className="relative flex items-center">
          <Search className="w-4 h-4 text-[#64748B] pointer-events-none absolute left-3" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Артикул, название или бренд"
            aria-label="Поиск по каталогу"
            className="w-full h-10 pl-9 pr-20 text-sm bg-[#F6F7FA] border border-[#C4CCDC] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:bg-white focus:border-[#102A83] focus:outline-none"
          />
          <button
            type="submit"
            className="absolute right-1 h-8 px-3 rounded text-xs font-medium bg-[#102A83] text-white cursor-pointer"
          >
            Найти
          </button>
        </form>
      </div>

      {/* Mobile slide-over navigation */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/45"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative w-80 max-w-[85vw] bg-white h-full shadow-xl flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#DDE2EC]">
              <BrandLogo variant="color" className="h-6 w-auto" />
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Закрыть меню"
                className="w-9 h-9 inline-flex items-center justify-center rounded text-[#475569] hover:bg-[#F6F7FA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 px-2" aria-label="Мобильное меню">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `block px-3 py-2.5 rounded-md text-base font-medium ${
                      isActive
                        ? 'bg-[#EEF2FB] text-[#102A83]'
                        : 'text-[#0F172A] hover:bg-[#F6F7FA]'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <div className="p-4 border-t border-[#DDE2EC] bg-[#F6F7FA] space-y-2.5 text-sm">
              {COMPANY.phones.map((phone) => (
                <a
                  key={phone.href}
                  href={phone.href}
                  className="flex items-center gap-2 font-medium text-[#0F172A] tabular-nums"
                >
                  <Phone className="w-4 h-4 text-[#102A83]" />
                  <span>{phone.display}</span>
                </a>
              ))}
              <a
                href={`mailto:${COMPANY.email}`}
                className="flex items-center gap-2 text-[#102A83]"
              >
                <Mail className="w-4 h-4" />
                {COMPANY.email}
              </a>
              <p className="text-xs text-[#475569]">{COMPANY.addressShort}</p>
              <p className="text-xs text-[#475569]">{COMPANY.workingHours}</p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

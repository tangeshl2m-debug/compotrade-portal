import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useContent } from '../context/ContentContext';
import { CATEGORIES } from '../data/categories';
import { formatRateRu, useCbrRates } from '../hooks/useCbrRates';

export function Footer() {
  const { company: COMPANY } = useContent();
  const cbrRates = useCbrRates();
  return (
    <footer className="bg-[#0F172A] text-[#CBD5E1] border-t border-[#1E293B]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand & legal */}
          <div className="space-y-4">
            <Link to="/" className="inline-block" aria-label="Компотрейд — на главную">
              <BrandLogo variant="light" className="h-7 w-auto" />
            </Link>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Поставка электронных компонентов, радарных датчиков, высоковольтных
              электроприводов и измерительной техники для предприятий России с {COMPANY.foundedYear} года.
            </p>
            <div className="text-xs text-[#94A3B8] space-y-1 tabular-nums">
              <p className="font-medium text-[#E2E8F0]">{COMPANY.legalName}</p>
              <p>ИНН {COMPANY.inn} / КПП {COMPANY.kpp}</p>
              <p>ОГРН {COMPANY.ogrn}</p>
            </div>
          </div>

          {/* Catalog links */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Каталог</h3>
            <ul className="space-y-2 text-sm">
              {CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to={`/catalog/${cat.slug}`}
                    className="text-[#94A3B8] hover:text-white transition-colors"
                  >
                    {cat.shortName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company links */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Разделы</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/catalog" className="text-[#94A3B8] hover:text-white transition-colors">
                  Весь каталог
                </Link>
              </li>
              <li>
                <Link to="/vendors" className="text-[#94A3B8] hover:text-white transition-colors">
                  Производители
                </Link>
              </li>
              <li>
                <Link to="/quick-order" className="text-[#94A3B8] hover:text-white transition-colors">
                  Заказ по списку артикулов
                </Link>
              </li>
              <li>
                <Link to="/compare" className="text-[#94A3B8] hover:text-white transition-colors">
                  Сравнение моделей
                </Link>
              </li>
              <li>
                <Link to="/delivery" className="text-[#94A3B8] hover:text-white transition-colors">
                  Оплата и доставка
                </Link>
              </li>
              <li>
                <Link to="/news" className="text-[#94A3B8] hover:text-white transition-colors">
                  Новости и новинки
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-[#94A3B8] hover:text-white transition-colors">
                  О компании и реквизиты
                </Link>
              </li>
              <li>
                <Link to="/contacts" className="text-[#94A3B8] hover:text-white transition-colors">
                  Контакты
                </Link>
              </li>
            </ul>
          </div>

          {/* Contacts */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Контакты</h3>
            <div className="space-y-3 text-sm">
              {COMPANY.phones.map((phone) => (
                <a
                  key={phone.href}
                  href={phone.href}
                  className="flex items-start gap-2.5 text-white hover:text-[#F59E0B] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
                  <span>
                    <span className="font-medium tabular-nums block">{phone.display}</span>
                    <span className="text-xs text-[#94A3B8]">{phone.label}</span>
                  </span>
                </a>
              ))}
              <a
                href={`mailto:${COMPANY.email}`}
                className="flex items-center gap-2.5 text-[#E2E8F0] hover:text-[#F59E0B] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#F59E0B] shrink-0" />
                {COMPANY.email}
              </a>
              <div className="flex items-start gap-2.5 text-[#94A3B8]">
                <MapPin className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
                <span>{COMPANY.addressFull}</span>
              </div>
              <div className="flex items-start gap-2.5 text-[#94A3B8]">
                <Clock className="w-4 h-4 text-[#F59E0B] mt-0.5 shrink-0" />
                <span>
                  {COMPANY.workingHours}
                  <br />
                  {COMPANY.workingDaysOff}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#1E293B] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <p>© {COMPANY.foundedYear}–{COMPANY.currentYear} {COMPANY.legalName}. Все права защищены.</p>
            {cbrRates && (
              <a
                href="https://www.cbr.ru/currency_base/daily/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-[#CBD5E1] hover:text-white bg-[#1E293B] px-2 py-0.5 rounded tabular-nums transition-colors"
                title="Официальные курсы валют на сайте ЦБ РФ (cbr.ru)"
              >
                ЦБ РФ{cbrRates.dateLabel ? ` (${cbrRates.dateLabel})` : ''}: USD {formatRateRu(cbrRates.usd)} ₽ · EUR {formatRateRu(cbrRates.eur)} ₽
              </a>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/privacy" className="hover:text-white underline-offset-4 hover:underline">
              Политика конфиденциальности (152-ФЗ)
            </Link>
            <span>Цены и наличие носят информационный характер</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

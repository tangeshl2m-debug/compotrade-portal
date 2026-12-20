import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Info } from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { usePageMeta } from '../hooks/usePageMeta';

export function AboutPage() {
  const { company: COMPANY, vendors } = useContent();
  usePageMeta(
    'О компании и реквизиты — ООО «Компотрейд»',
    'Сведения и юридические реквизиты ООО «КОМПОТРЕЙД» (ИНН 6671196874, ОГРН 1069671052637). Поставка электронных компонентов с 2005 года, г. Екатеринбург.'
  );

  const [copied, setCopied] = useState(false);

  const handleCopyRequisites = async () => {
    const lines = [
      COMPANY.legalName,
      `ИНН: ${COMPANY.inn}`,
      `КПП: ${COMPANY.kpp}`,
      `ОГРН: ${COMPANY.ogrn}`,
      `ОКПО: ${COMPANY.okpo}`,
      `Адрес: ${COMPANY.addressFull}`,
      `Телефон: ${COMPANY.phones.map((p) => p.display).join(', ')}`,
      `Email: ${COMPANY.email}`,
    ];
    if (!COMPANY.bankUpdateRequired && COMPANY.bankDetails.bankName) {
      lines.push(
        `Банк: ${COMPANY.bankDetails.bankName}`,
        `Р/с: ${COMPANY.bankDetails.settlementAccount}`,
        `К/с: ${COMPANY.bankDetails.correspondentAccount}`,
        `БИК: ${COMPANY.bankDetails.bik}`
      );
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium">О компании</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
            О компании {COMPANY.legalName}
          </h1>
          <p className="text-sm sm:text-base text-[#334155] leading-relaxed">
            ООО «Компотрейд» работает на рынке поставок электронных компонентов и
            специализированного оборудования с {COMPANY.foundedYear} года. Офис компании
            расположен в Екатеринбурге, поставки осуществляются предприятиям, конструкторским бюро
            и интеграторам по всей России.
          </p>
          <p className="text-sm sm:text-base text-[#334155] leading-relaxed">
            Основные направления: радарные датчики для беспилотного и промышленного транспорта,
            силовые электроприводы 400 В, модули спутниковой навигации GPS/ГЛОНАСС и инерционные
            блоки измерения (ИБИ), промышленная оптика, а также широкая элементная база пассивных,
            полупроводниковых и коммутационных компонентов.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-white border border-[#DDE2EC] rounded-md p-4">
              <div className="font-mono text-xl font-bold text-[#102A83] tabular-nums">
                с {COMPANY.foundedYear}
              </div>
              <div className="text-xs text-[#475569] mt-1">
                года на рынке B2B-поставок электроники
              </div>
            </div>
            <div className="bg-white border border-[#DDE2EC] rounded-md p-4">
              <div className="font-mono text-xl font-bold text-[#102A83] tabular-nums">
                {vendors.length}+ брендов
              </div>
              <div className="text-xs text-[#475569] mt-1">
                производителей в каталоге поставок и под заказ
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/quick-order"
              className="h-10 px-4 rounded-md bg-[#102A83] hover:bg-[#0B1E61] text-white text-sm font-medium inline-flex items-center"
            >
              Заказ по списку артикулов
            </Link>
            <Link
              to="/contacts"
              className="h-10 px-4 rounded-md border border-[#C4CCDC] bg-white hover:bg-[#F6F7FA] text-sm font-medium text-[#0F172A] inline-flex items-center"
            >
              Контакты и схема проезда
            </Link>
          </div>
        </div>

        {/* Legal requisites */}
        <aside className="lg:col-span-5 bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F1F4F9] border-b border-[#DDE2EC] flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">Юридические реквизиты</h2>
            <button
              type="button"
              onClick={handleCopyRequisites}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#102A83] hover:underline cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Скопировано' : 'Скопировать'}
            </button>
          </div>

          <dl className="divide-y divide-[#EEF1F6] text-sm">
            <div className="px-5 py-3 flex justify-between gap-4">
              <dt className="text-[#64748B]">Наименование</dt>
              <dd className="font-medium text-[#0F172A] text-right">{COMPANY.legalName}</dd>
            </div>
            <div className="px-5 py-3 flex justify-between gap-4">
              <dt className="text-[#64748B]">ИНН</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">{COMPANY.inn}</dd>
            </div>
            <div className="px-5 py-3 flex justify-between gap-4">
              <dt className="text-[#64748B]">КПП</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">{COMPANY.kpp}</dd>
            </div>
            <div className="px-5 py-3 flex justify-between gap-4">
              <dt className="text-[#64748B]">ОГРН</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">{COMPANY.ogrn}</dd>
            </div>
            <div className="px-5 py-3 flex justify-between gap-4">
              <dt className="text-[#64748B]">ОКПО</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">{COMPANY.okpo}</dd>
            </div>
            <div className="px-5 py-3 flex justify-between gap-4">
              <dt className="text-[#64748B]">Адрес офиса</dt>
              <dd className="text-[#0F172A] text-right">{COMPANY.addressFull}</dd>
            </div>
          </dl>

          <div className="p-4 bg-[#F8FAFC] border-t border-[#DDE2EC]">
            {COMPANY.bankUpdateRequired ? (
              <div className="flex items-start gap-2.5 text-xs text-[#475569] leading-relaxed">
                <Info className="w-4 h-4 text-[#102A83] shrink-0 mt-0.5" />
                <p>
                  Актуальные банковские реквизиты для оплаты указываются в выставленном счёте и
                  договоре поставки. При необходимости запросите карточку предприятия по адресу{' '}
                  <a href={`mailto:${COMPANY.email}`} className="text-[#102A83] hover:underline">
                    {COMPANY.email}
                  </a>
                  .
                </p>
              </div>
            ) : (
              <dl className="space-y-1.5 text-xs">
                <div>
                  <dt className="text-[#64748B]">Банк</dt>
                  <dd className="font-medium text-[#0F172A]">{COMPANY.bankDetails.bankName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B]">Р/с</dt>
                  <dd className="font-mono text-[#0F172A]">{COMPANY.bankDetails.settlementAccount}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B]">К/с</dt>
                  <dd className="font-mono text-[#0F172A]">
                    {COMPANY.bankDetails.correspondentAccount}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#64748B]">БИК</dt>
                  <dd className="font-mono text-[#0F172A]">{COMPANY.bankDetails.bik}</dd>
                </div>
              </dl>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

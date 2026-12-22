import { Link } from 'react-router-dom';
import {
  FileCheck2,
  MapPin,
  PackageCheck,
  QrCode,
  Receipt,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { usePageMeta } from '../hooks/usePageMeta';

export function DeliveryPage() {
  const { company: COMPANY } = useContent();
  usePageMeta(
    'Оплата и доставка — ООО «Компотрейд»',
    'Условия работы с юридическими лицами: безналичный расчёт с НДС, ЭДО (Диадок / СБИС), сроки поставки, доставка транспортными компаниями по РФ и самовывоз в Екатеринбурге.'
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium">Оплата и доставка</span>
      </nav>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Оплата, доставка и условия работы
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-[72ch]">
          Работаем с юридическими лицами, конструкторскими бюро, интеграторами и ИП по всей России.
          Отгрузка осуществляется из Екатеринбурга с полным пакетом закрывающих документов.
        </p>
      </div>

      {/* Main cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-white border border-[#DDE2EC] rounded-md p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-[#0F172A]">Оплата и документы</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[#334155] leading-relaxed list-disc pl-5">
            <li>
              <strong>Безналичный расчёт с НДС</strong> на основании выставленного счёта или
              заключённого договора поставки.
            </li>
            <li>
              Актуальные банковские реквизиты для перечисления указываются в счёте на оплату.
            </li>
            <li>
              <strong>Закрывающие документы:</strong> УПД (или ТОРГ-12 и счёт-фактура), при
              необходимости — договор спецификации и сопроводительная документация производителя.
            </li>
            <li>
              <strong>Электронный документооборот (ЭДО):</strong> поддерживаем обмен документами
              (подробности идентификатора ЭДО уточняйте у менеджера).
            </li>
          </ul>
        </section>

        <section className="bg-white border border-[#DDE2EC] rounded-md p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-[#0F172A]">Доставка по России</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[#334155] leading-relaxed list-disc pl-5">
            <li>
              <strong>Транспортные компании:</strong> Деловые Линии, СДЭК, ПЭК, Байкал-Сервис и
              другие ТК по согласованию с заказчиком.
            </li>
            <li>
              <strong>Сроки отгрузки:</strong> складские позиции передаются в доставку в течение
              1–2 рабочих дней после поступления оплаты.
            </li>
            <li>
              <strong>Заказные позиции:</strong> точный срок поставки из-за рубежа или со складов
              партнёров фиксируется в коммерческом предложении и спецификации.
            </li>
            <li>
              Стоимость доставки оплачивается по тарифам выбранной ТК либо включается в счёт.
            </li>
          </ul>
        </section>

        <section className="bg-white border border-[#DDE2EC] rounded-md p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-[#0F172A]">Самовывоз в Екатеринбурге</h2>
          </div>
          <p className="text-sm text-[#334155] leading-relaxed">
            Получить заказ можно в офисе компании по адресу:{' '}
            <strong>{COMPANY.addressFull}</strong> ({COMPANY.workingHours},{' '}
            {COMPANY.workingDaysOff.toLowerCase()}).
          </p>
          <p className="text-sm text-[#475569] leading-relaxed">
            Для получения заказа потребуется доверенность от организации или печать, а также
            документ, удостоверяющий личность. Просим предварительно согласовать время визита по
            телефону{' '}
            <a href={COMPANY.phones[0].href} className="font-medium text-[#102A83] tabular-nums">
              {COMPANY.phones[0].display}
            </a>
            .
          </p>
        </section>

        <section className="bg-white border border-[#DDE2EC] rounded-md p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
              <PackageCheck className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-[#0F172A]">Упаковка и входной контроль</h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[#334155] leading-relaxed list-disc pl-5">
            <li>
              Компоненты, чувствительные к статическому электричеству, упаковываются в
              антистатическую ESD-тару.
            </li>
            <li>
              Минимальная партия заказа (MOQ / MPQ) указывается для каждой позиции в каталоге и в
              коммерческом предложении.
            </li>
            <li>
              По запросу подбираем функциональные и pin-to-pin аналоги для снятых с производства или
              труднодоступных импортных позиций.
            </li>
          </ul>
        </section>
      </div>

      {/* Honest Sign & EDO section */}
      <section
        id="honest-sign"
        className="bg-white border border-teal-200 rounded-md p-6 space-y-4 scroll-mt-24"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-teal-50 text-[#0F766E] border border-teal-200 flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">
              Маркировка «Честный знак» и электронный документооборот (ЭДО)
            </h2>
            <p className="text-xs text-[#475569]">
              Требования по маркировке радиоэлектронной продукции и передаче УПД для юридических лиц
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#334155] leading-relaxed">
          <ul className="space-y-2 list-disc pl-5">
            <li>
              Позиции, подлежащие обязательной маркировке <strong>«Честный знак»</strong> (включая
              категории радиоэлектроники с поэтапным вводом с 1 мая 2026 года), помечаются
              соответствующим значком в каталоге и в счёте.
            </li>
            <li>
              Передача кодов маркировки Data Matrix выполняется через <strong>УПД в системе ЭДО</strong>{' '}
              (Диадок, СБИС и совместимые операторы) одновременно с отгрузкой товара.
            </li>
          </ul>
          <ul className="space-y-2 list-disc pl-5">
            <li>
              Для приёмки маркированной продукции покупателю необходимы регистрация в системе
              «Честный знак», активный ЭДО и усиленная квалифицированная электронная подпись (УКЭП).
            </li>
            <li>
              Если вам требуется уточнить, попадает ли конкретный артикул под обязательную
              маркировку, — отметьте это в комментарии к запросу КП, и менеджер проверит код ТН ВЭД.
            </li>
          </ul>
        </div>
      </section>

      {/* CTA strip */}
      <section className="bg-[#EEF2FB] border border-[#C4CCDC] rounded-md p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#102A83]">
            <ShieldCheck className="w-4 h-4" />
            Нужен расчёт сроков и доставки под ваш проект?
          </div>
          <p className="text-sm text-[#334155]">
            Передайте список артикулов — подготовим коммерческое предложение со сроками и
            вариантами аналогов.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/quick-order"
            className="h-10 px-4 rounded-md bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <FileCheck2 className="w-4 h-4" />
            Заказ по списку
          </Link>
          <Link
            to="/about"
            className="h-10 px-4 rounded-md bg-white border border-[#C4CCDC] hover:border-[#102A83] text-sm font-medium text-[#0F172A] inline-flex items-center"
          >
            Реквизиты компании
          </Link>
        </div>
      </section>
    </div>
  );
}

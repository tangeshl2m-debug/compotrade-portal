import { Link } from 'react-router-dom';
import { useContent } from '../context/ContentContext';
import { usePageMeta } from '../hooks/usePageMeta';

export function PrivacyPage() {
  const { company: COMPANY } = useContent();
  usePageMeta(
    'Политика конфиденциальности (152-ФЗ) — ООО «Компотрейд»',
    'Политика в отношении обработки персональных данных пользователей сайта compotrade.ru в соответствии с Федеральным законом № 152-ФЗ.'
  );

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium">Политика конфиденциальности</span>
      </nav>

      <article className="bg-white border border-[#DDE2EC] rounded-md p-6 sm:p-8 space-y-6 text-sm text-[#334155] leading-relaxed">
        <header className="border-b border-[#EEF1F6] pb-4">
          <h1 className="text-2xl font-bold text-[#0F172A]">
            Политика в отношении обработки персональных данных
          </h1>
          <p className="text-xs text-[#64748B] mt-1.5">
            В соответствии с Федеральным законом от 27.07.2006 № 152-ФЗ «О персональных данных»
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#0F172A]">1. Общие положения</h2>
          <p>
            Настоящая Политика определяет порядок обработки и меры по обеспечению безопасности
            персональных данных, предпринимаемые оператором {COMPANY.legalName} (ИНН{' '}
            {COMPANY.inn}, ОГРН {COMPANY.ogrn}, адрес: {COMPANY.addressFull}) на сайте{' '}
            <span className="font-mono text-xs">www.compotrade.ru</span>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#0F172A]">
            2. Перечень обрабатываемых данных
          </h2>
          <p>При заполнении форм запроса коммерческого предложения и обратной связи сайт может обрабатывать:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>фамилию, имя, отчество контактного лица;</li>
            <li>наименование организации и ИНН (для подготовки счёта и договора);</li>
            <li>контактный номер телефона и адрес электронной почты;</li>
            <li>текст обращения и прикреплённые файлы спецификаций (BOM);</li>
            <li>обезличенные технические данные (cookie, метрики Яндекс.Метрики) для анализа работы сайта.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#0F172A]">3. Цели обработки</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>подготовка и направление коммерческих предложений, счетов и договоров поставки;</li>
            <li>обработка обращений, консультации по подбору компонентов и аналогов;</li>
            <li>исполнение обязательств перед контрагентами и требований законодательства РФ;</li>
            <li>улучшение качества работы сайта и удобства каталога.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#0F172A]">
            4. Условия обработки, хранения и защиты
          </h2>
          <p>
            Обработка персональных данных осуществляется исключительно с согласия субъекта
            персональных данных (отметка соответствующего чекбокса в форме). Оператор принимает
            необходимые правовые, организационные и технические меры для защиты данных от
            неправомерного доступа, в том числе передачу данных по защищённому протоколу HTTPS.
          </p>
          <p>
            Данные не передаются третьим лицам, за исключением случаев, предусмотренных
            законодательством РФ либо необходимых для исполнения заявки (например, службы доставки).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#0F172A]">
            5. Права субъекта и отзыв согласия
          </h2>
          <p>
            Пользователь вправе запросить уточнение, блокирование или удаление своих персональных
            данных, а также отозвать согласие на их обработку, направив письменное обращение на
            электронную почту{' '}
            <a href={`mailto:${COMPANY.email}`} className="text-[#102A83] font-medium hover:underline">
              {COMPANY.email}
            </a>{' '}
            или по адресу: {COMPANY.addressFull}.
          </p>
        </section>
      </article>
    </div>
  );
}

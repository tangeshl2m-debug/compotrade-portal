import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { useOrders } from '../context/OrdersContext';
import { usePageMeta } from '../hooks/usePageMeta';

export function ContactsPage() {
  const { company: COMPANY } = useContent();
  const { recordLocalOrder } = useOrders();
  usePageMeta(
    'Контакты — ООО «Компотрейд» (г. Екатеринбург)',
    'Адрес офиса в Екатеринбурге (пр. Ленина, 24/8, офис 428), телефоны отдела продаж +7 (343) 371-01-04 и +7 (343) 371-98-66, email info@compotrade.ru, схема проезда и форма связи.'
  );

  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentInfo, setSentInfo] = useState<string | null>(null);
  const loadedAtRef = useRef<number>(Date.now());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!contact.trim() || !phone.trim()) {
      setError('Заполните обязательные поля: Контактное лицо и Телефон.');
      return;
    }
    if (!consent) {
      setError('Необходимо подтвердить согласие на обработку персональных данных.');
      return;
    }

    setIsSubmitting(true);
    const formData = new FormData();
    formData.append('type', 'contact');
    formData.append('contact', contact.trim());
    formData.append('phone', phone.trim());
    formData.append('email', email.trim());
    formData.append('comment', message.trim());
    formData.append('consent', consent ? '1' : '0');
    formData.append('website', honeypot);
    formData.append('elapsed_ms', String(Date.now() - loadedAtRef.current));

    try {
      const response = await fetch('/api/rfq.php', {
        method: 'POST',
        body: formData,
      });
      const contentType = response.headers.get('content-type') ?? '';
      if (response.ok && contentType.includes('application/json')) {
        const data = (await response.json()) as { ok?: boolean; requestId?: string; message?: string };
        if (data.ok) {
          recordLocalOrder({
            id: data.requestId ?? `MSG-${Date.now().toString().slice(-6)}`,
            type: 'contact',
            createdAt: new Date().toISOString(),
            status: 'new',
            organization: 'Обращение с сайта',
            contact: contact.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
            comment: message.trim() || undefined,
            allowAnalogs: false,
            items: [],
          });
          setSentInfo('Сообщение отправлено. Специалист свяжется с вами в рабочее время.');
          setContact('');
          setPhone('');
          setEmail('');
          setMessage('');
          setConsent(false);
          setIsSubmitting(false);
          return;
        }
        throw new Error(data.message ?? 'Ошибка обработки запроса.');
      }

      if (response.status === 404 || response.status === 405 || !contentType.includes('application/json')) {
        const reqId = `MSG-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        recordLocalOrder({
          id: reqId,
          type: 'contact',
          createdAt: new Date().toISOString(),
          status: 'new',
          organization: 'Обращение с сайта',
          contact: contact.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          comment: message.trim() || undefined,
          allowAnalogs: false,
          items: [],
        });
        setSentInfo(
          'Сообщение сохранено во вкладке «Заявки» панели администратора (в режиме предпросмотра). На боевом сервере оно также отправится на info@compotrade.ru.'
        );
        setContact('');
        setPhone('');
        setEmail('');
        setMessage('');
        setConsent(false);
        setIsSubmitting(false);
        return;
      }

      throw new Error(`Ошибка отправки (HTTP ${response.status})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отправить сообщение.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium">Контакты</span>
      </nav>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Контакты</h1>
        <p className="text-sm text-[#475569] mt-1.5">
          Офис {COMPANY.legalName} в г. Екатеринбург. Работаем с предприятиями по всей России.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Contact info cards */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-4">
            {COMPANY.phones.map((p) => (
              <div key={p.href} className="flex items-start gap-3">
                <div className="w-9 h-9 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-[#64748B]">{p.label}</div>
                  <a
                    href={p.href}
                    className="text-base font-semibold text-[#0F172A] hover:text-[#102A83] tabular-nums"
                  >
                    {p.display}
                  </a>
                </div>
              </div>
            ))}

            <div className="flex items-start gap-3 pt-2 border-t border-[#EEF1F6]">
              <div className="w-9 h-9 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs text-[#64748B]">Электронная почта</div>
                <a
                  href={`mailto:${COMPANY.email}`}
                  className="text-base font-semibold text-[#102A83] hover:underline"
                >
                  {COMPANY.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-2 border-t border-[#EEF1F6]">
              <div className="w-9 h-9 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs text-[#64748B]">Адрес</div>
                <p className="text-sm font-medium text-[#0F172A]">{COMPANY.addressFull}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-2 border-t border-[#EEF1F6]">
              <div className="w-9 h-9 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs text-[#64748B]">Режим работы</div>
                <p className="text-sm text-[#0F172A]">
                  {COMPANY.workingHours}
                  <br />
                  <span className="text-[#475569]">{COMPANY.workingDaysOff}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#DDE2EC] rounded-md p-4 text-xs text-[#475569] space-y-1">
            <p className="font-semibold text-[#0F172A]">{COMPANY.legalName}</p>
            <p className="tabular-nums">
              ИНН {COMPANY.inn} / КПП {COMPANY.kpp} / ОГРН {COMPANY.ogrn}
            </p>
            <Link to="/about" className="inline-block text-[#102A83] font-medium hover:underline pt-1">
              Все реквизиты компании
            </Link>
          </div>
        </div>

        {/* Feedback form */}
        <div className="lg:col-span-7 bg-white border border-[#DDE2EC] rounded-md p-6">
          <h2 className="text-lg font-bold text-[#0F172A]">Обратная связь</h2>
          <p className="text-xs text-[#475569] mt-1 mb-5">
            Для подбора нескольких позиций удобнее воспользоваться{' '}
            <Link to="/quick-order" className="text-[#102A83] hover:underline">
              формой заказа по списку артикулов
            </Link>
            .
          </p>

          {sentInfo ? (
            <div className="p-4 rounded-md bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-sm text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{sentInfo}</p>
                <button
                  type="button"
                  onClick={() => setSentInfo(null)}
                  className="text-xs font-semibold text-emerald-800 underline cursor-pointer"
                >
                  Отправить ещё одно сообщение
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                className="hidden"
                aria-hidden="true"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="c-name" className="block text-xs font-medium text-[#334155] mb-1">
                    Контактное лицо <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Как к вам обращаться"
                    className="w-full h-10 px-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="c-phone" className="block text-xs font-medium text-[#334155] mb-1">
                    Телефон <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="c-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+7 (___) ___-__-__"
                    className="w-full h-10 px-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="c-email" className="block text-xs font-medium text-[#334155] mb-1">
                  Электронная почта
                </label>
                <input
                  id="c-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.ru"
                  className="w-full h-10 px-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="c-msg" className="block text-xs font-medium text-[#334155] mb-1">
                  Ваш вопрос или запрос
                </label>
                <textarea
                  id="c-msg"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Опишите задачу, интересующие артикулы или производителя"
                  className="w-full p-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none resize-y"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#475569] leading-relaxed cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-[#102A83] shrink-0"
                />
                <span>
                  Я даю согласие на обработку персональных данных в соответствии с{' '}
                  <Link to="/privacy" className="text-[#102A83] underline hover:no-underline">
                    Политикой конфиденциальности
                  </Link>{' '}
                  (152-ФЗ).
                </span>
              </label>

              {error && (
                <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="h-11 px-6 rounded-md bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {isSubmitting ? 'Отправка...' : 'Отправить сообщение'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Embedded Yandex Map */}
      <section className="bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
        <div className="px-5 py-3 bg-[#F1F4F9] border-b border-[#DDE2EC] flex items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-[#0F172A]">Схема проезда</span>
          <span className="text-xs text-[#475569]">{COMPANY.addressFull}</span>
        </div>
        <div className="w-full h-[360px] bg-[#F1F5F9]">
          <iframe
            src={COMPANY.yandexMapUrl}
            title="Офис ООО Компотрейд на карте Яндекса"
            className="w-full h-full border-0"
            loading="lazy"
          />
        </div>
      </section>
    </div>
  );
}

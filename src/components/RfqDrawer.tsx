import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  Paperclip,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useRfq } from '../context/RfqContext';
import { COMPANY } from '../data/company';

interface SubmittedInfo {
  requestId: string;
  mode: 'server' | 'preview';
  message: string;
}

const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv', '.pdf', '.txt'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function RfqDrawer() {
  const {
    items,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    clearItems,
    addCustomPart,
    exportCsv,
    copySummaryText,
  } = useRfq();

  const [manualPart, setManualPart] = useState('');
  const [manualQty, setManualQty] = useState('1');

  const [org, setOrg] = useState('');
  const [inn, setInn] = useState('');
  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [comment, setComment] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [bomFile, setBomFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedInfo | null>(null);
  const openedAtRef = useRef<number>(Date.now());
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isDrawerOpen) {
      openedAtRef.current = Date.now();
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isDrawerOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDrawerOpen) closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) return null;

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPart.trim()) return;
    const qty = parseInt(manualQty, 10);
    addCustomPart(manualPart.trim(), Number.isFinite(qty) && qty > 0 ? qty : 1);
    setManualPart('');
    setManualQty('1');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = '.' + (file.name.split('.').pop()?.toLowerCase() ?? '');
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setError(`Недопустимый формат файла. Разрешены: ${ALLOWED_EXTENSIONS.join(', ')}`);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Размер файла превышает 10 МБ.');
      return;
    }
    setError(null);
    setBomFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0 && !bomFile && !comment.trim()) {
      setError('Добавьте хотя бы одну позицию, прикрепите файл спецификации или опишите запрос.');
      return;
    }
    if (!org.trim() || !contact.trim() || !phone.trim()) {
      setError('Заполните обязательные поля: Организация, Контактное лицо и Телефон.');
      return;
    }
    if (!consent) {
      setError('Необходимо подтвердить согласие на обработку персональных данных.');
      return;
    }

    setIsSubmitting(true);
    const formData = new FormData();
    formData.append('type', 'rfq');
    formData.append('organization', org.trim());
    formData.append('inn', inn.trim());
    formData.append('contact', contact.trim());
    formData.append('phone', phone.trim());
    formData.append('email', email.trim());
    formData.append('comment', comment.trim());
    formData.append('consent', consent ? '1' : '0');
    formData.append('website', honeypot);
    formData.append('elapsed_ms', String(Date.now() - openedAtRef.current));
    formData.append('items', JSON.stringify(items));
    if (bomFile) {
      formData.append('bom_file', bomFile);
    }

    try {
      const response = await fetch('/api/rfq.php', {
        method: 'POST',
        body: formData,
      });

      const contentType = response.headers.get('content-type') ?? '';
      if (response.ok && contentType.includes('application/json')) {
        const data = (await response.json()) as { ok?: boolean; requestId?: string; message?: string };
        if (data.ok) {
          setSubmitted({
            requestId: data.requestId ?? `CT-${Date.now().toString().slice(-6)}`,
            mode: 'server',
            message: 'Запрос КП отправлен отделу продаж ООО «Компотрейд».',
          });
          setIsSubmitting(false);
          return;
        }
        throw new Error(data.message ?? 'Сервер отклонил заявку.');
      }

      // If running under vite dev/preview where PHP endpoint returns 404 or static file
      if (response.status === 404 || response.status === 405 || !contentType.includes('application/json')) {
        setSubmitted({
          requestId: `DEMO-${Date.now().toString().slice(-6)}`,
          mode: 'preview',
          message:
            'Локальный режим предпросмотра: PHP-обработчик /api/rfq.php не подключён. На боевом сервере заявка автоматически уйдёт на email и в Telegram.',
        });
        setIsSubmitting(false);
        return;
      }

      throw new Error(`Ошибка отправки (HTTP ${response.status})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось отправить запрос.';
      setError(msg);
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmitted(null);
    clearItems();
    setBomFile(null);
    setComment('');
    setConsent(false);
    closeDrawer();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Запрос коммерческого предложения">
      <div className="fixed inset-0 bg-[#0F172A]/45" onClick={closeDrawer} />

      <div className="relative w-full max-w-[540px] bg-white h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DDE2EC] flex items-center justify-between gap-3 bg-[#F6F7FA]">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Запрос коммерческого предложения
            </h2>
            <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
              Позиций в списке: {items.length}
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Закрыть панель запроса КП"
            className="w-9 h-9 inline-flex items-center justify-center rounded border border-[#DDE2EC] bg-white text-[#475569] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto eng-scroll p-5 space-y-6">
          {submitted ? (
            <div className="space-y-4">
              <div className="p-4 rounded-md bg-emerald-50 border border-emerald-200 flex gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-emerald-900">
                    Заявка сформирована — <span className="font-mono">{submitted.requestId}</span>
                  </p>
                  <p className="text-emerald-800">{submitted.message}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copySummaryText}
                  className="h-9 px-3 rounded border border-[#C4CCDC] text-xs font-medium text-[#0F172A] hover:bg-[#F6F7FA] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Скопировать список
                </button>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="h-9 px-3 rounded border border-[#C4CCDC] text-xs font-medium text-[#0F172A] hover:bg-[#F6F7FA] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Скачать CSV
                  </button>
                )}
              </div>

              <p className="text-xs text-[#475569]">
                По срочным поставкам звоните:{' '}
                <a href={COMPANY.phones[0].href} className="font-medium text-[#102A83] tabular-nums">
                  {COMPANY.phones[0].display}
                </a>{' '}
                или пишите на{' '}
                <a href={`mailto:${COMPANY.email}`} className="font-medium text-[#102A83]">
                  {COMPANY.email}
                </a>
                .
              </p>

              <button
                type="button"
                onClick={resetForm}
                className="w-full h-10 rounded-md bg-[#102A83] text-white text-sm font-medium hover:bg-[#0B1E61] cursor-pointer"
              >
                Закрыть и очистить список
              </button>
            </div>
          ) : (
            <>
              {/* Item list */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Выбранные позиции</h3>
                  {items.length > 0 && (
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={exportCsv}
                        className="text-[#102A83] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                      <button
                        type="button"
                        onClick={clearItems}
                        className="text-[#64748B] hover:text-red-700 cursor-pointer"
                      >
                        Очистить
                      </button>
                    </div>
                  )}
                </div>

                {items.length === 0 ? (
                  <div className="p-4 rounded-md bg-[#F6F7FA] border border-dashed border-[#C4CCDC] text-sm text-[#475569]">
                    Список пока пуст. Добавьте позиции из каталога, введите артикул ниже или
                    прикрепите готовый файл спецификации (BOM).
                  </div>
                ) : (
                  <ul className="divide-y divide-[#DDE2EC] border border-[#DDE2EC] rounded-md bg-white">
                    {items.map((item) => (
                      <li key={item.id} className="p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#102A83] break-words">
                            {item.partNumber}
                          </div>
                          <div className="text-xs text-[#0F172A] truncate">{item.title}</div>
                          <div className="text-[11px] text-[#64748B]">{item.vendorName}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => updateQuantity(item.id, parseInt(e.target.value, 10))}
                            aria-label={`Количество для ${item.partNumber}`}
                            className="w-16 h-8 px-2 text-xs font-mono tabular-nums border border-[#C4CCDC] rounded bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Удалить ${item.partNumber}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded text-[#64748B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Quick manual add */}
                <form onSubmit={handleAddManual} className="flex gap-2">
                  <input
                    type="text"
                    value={manualPart}
                    onChange={(e) => setManualPart(e.target.value)}
                    placeholder="Добавить свой артикул вручную"
                    className="flex-1 min-w-0 h-9 px-3 text-xs border border-[#C4CCDC] rounded bg-[#F6F7FA] focus:bg-white focus:border-[#102A83] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={manualQty}
                    onChange={(e) => setManualQty(e.target.value)}
                    aria-label="Количество"
                    className="w-16 h-9 px-2 text-xs font-mono tabular-nums border border-[#C4CCDC] rounded bg-[#F6F7FA] focus:bg-white focus:border-[#102A83] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded border border-[#102A83] text-[#102A83] text-xs font-medium hover:bg-[#EEF2FB] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Добавить
                  </button>
                </form>
              </section>

              {/* Contact form */}
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-[#DDE2EC] pt-5" noValidate>
                <h3 className="text-sm font-semibold text-[#0F172A]">Контакты для выставления КП</h3>

                {/* Anti-spam honeypot */}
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rfq-org" className="block text-xs font-medium text-[#334155] mb-1">
                      Организация <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="rfq-org"
                      type="text"
                      required
                      value={org}
                      onChange={(e) => setOrg(e.target.value)}
                      placeholder="ООО «Предприятие»"
                      className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="rfq-inn" className="block text-xs font-medium text-[#334155] mb-1">
                      ИНН
                    </label>
                    <input
                      id="rfq-inn"
                      type="text"
                      inputMode="numeric"
                      value={inn}
                      onChange={(e) => setInn(e.target.value)}
                      placeholder="6671000000"
                      className="w-full h-9 px-3 text-sm font-mono border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rfq-contact" className="block text-xs font-medium text-[#334155] mb-1">
                      Контактное лицо <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="rfq-contact"
                      type="text"
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="Имя и фамилия"
                      className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="rfq-phone" className="block text-xs font-medium text-[#334155] mb-1">
                      Телефон <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="rfq-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+7 (___) ___-__-__"
                      className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="rfq-email" className="block text-xs font-medium text-[#334155] mb-1">
                    Email для ответа
                  </label>
                  <input
                    id="rfq-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="supply@company.ru"
                    className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="rfq-comment" className="block text-xs font-medium text-[#334155] mb-1">
                    Комментарий, сроки или аналоги
                  </label>
                  <textarea
                    id="rfq-comment"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Укажите желаемые сроки поставки, допустимость замен или город доставки"
                    className="w-full p-3 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none resize-y"
                  />
                </div>

                {/* File upload */}
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ALLOWED_EXTENSIONS.join(',')}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded border border-[#DDE2EC] bg-[#F6F7FA]">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 text-xs font-medium text-[#102A83] hover:underline cursor-pointer"
                    >
                      <Paperclip className="w-4 h-4" />
                      {bomFile ? bomFile.name : 'Прикрепить спецификацию (XLSX, CSV, PDF, до 10 МБ)'}
                    </button>
                    {bomFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setBomFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        aria-label="Удалить файл"
                        className="text-[#64748B] hover:text-red-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 152-FZ Consent */}
                <label className="flex items-start gap-2.5 text-xs text-[#475569] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-[#C4CCDC] accent-[#102A83] shrink-0"
                  />
                  <span>
                    Я даю согласие на обработку персональных данных в соответствии с{' '}
                    <Link
                      to="/privacy"
                      onClick={closeDrawer}
                      className="text-[#102A83] underline hover:no-underline"
                    >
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
                  className="w-full h-11 rounded-md bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {isSubmitting ? 'Отправка запроса...' : 'Отправить запрос КП'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

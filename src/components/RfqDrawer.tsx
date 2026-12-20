import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  History,
  Paperclip,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useRfq } from '../context/RfqContext';
import { useContent } from '../context/ContentContext';
import { validateInn } from '../utils/inn';

interface SubmittedInfo {
  requestId: string;
  mode: 'server' | 'preview';
  message: string;
}

const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv', '.pdf', '.txt'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function RfqDrawer() {
  const { company: COMPANY } = useContent();
  const {
    items,
    history,
    attachedFile,
    allowAnalogs,
    isDrawerOpen,
    closeDrawer,
    setAttachedFile,
    setAllowAnalogs,
    updateQuantity,
    removeItem,
    clearItems,
    addCustomPart,
    recordSubmittedRequest,
    restoreFromHistory,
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
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedInfo | null>(null);
  const openedAtRef = useRef<number>(Date.now());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const innStatus = validateInn(inn);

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
    setAttachedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0 && !attachedFile && !comment.trim()) {
      setError('Добавьте хотя бы одну позицию, прикрепите файл спецификации или опишите запрос.');
      return;
    }
    if (!org.trim() || !contact.trim() || !phone.trim()) {
      setError('Заполните обязательные поля: Организация, Контактное лицо и Телефон.');
      return;
    }
    if (innStatus.status === 'invalid' || innStatus.status === 'incomplete') {
      setError(innStatus.message ?? 'Проверьте корректность ИНН.');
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
    formData.append('inn', inn.replace(/\D/g, ''));
    formData.append('contact', contact.trim());
    formData.append('phone', phone.trim());
    formData.append('email', email.trim());
    formData.append('comment', comment.trim());
    formData.append('allow_analogs', allowAnalogs ? '1' : '0');
    formData.append('consent', consent ? '1' : '0');
    formData.append('website', honeypot);
    formData.append('elapsed_ms', String(Date.now() - openedAtRef.current));
    formData.append('items', JSON.stringify(items));
    if (attachedFile) {
      formData.append('bom_file', attachedFile);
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
          const reqId = data.requestId ?? `CT-${Date.now().toString().slice(-6)}`;
          recordSubmittedRequest(reqId);
          setSubmitted({
            requestId: reqId,
            mode: 'server',
            message: 'Запрос КП отправлен отделу продаж ООО «Компотрейд».',
          });
          setIsSubmitting(false);
          return;
        }
        throw new Error(data.message ?? 'Сервер отклонил заявку.');
      }

      if (response.status === 404 || response.status === 405 || !contentType.includes('application/json')) {
        const reqId = `DEMO-${Date.now().toString().slice(-6)}`;
        recordSubmittedRequest(reqId);
        setSubmitted({
          requestId: reqId,
          mode: 'preview',
          message:
            'Демо-режим (без PHP-бэкенда): заявка сохранена в историю запросов. На боевом сервере она автоматически уйдёт на email и в Telegram.',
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
    setComment('');
    setConsent(false);
    closeDrawer();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Запрос коммерческого предложения"
    >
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
          <div className="flex items-center gap-2">
            {history.length > 0 && !submitted && (
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className={`h-9 px-2.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                  showHistory
                    ? 'bg-[#EEF2FB] border-[#102A83] text-[#102A83]'
                    : 'bg-white border-[#DDE2EC] text-[#475569] hover:text-[#102A83]'
                }`}
                title="История запросов"
              >
                <History className="w-3.5 h-3.5" />
                <span>{history.length}</span>
              </button>
            )}
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Закрыть панель запроса КП"
              className="w-9 h-9 inline-flex items-center justify-center rounded border border-[#DDE2EC] bg-white text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto eng-scroll p-5 space-y-5">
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
              {/* Recent history panel */}
              {showHistory && history.length > 0 && (
                <section className="p-3 rounded-md bg-[#F6F7FA] border border-[#DDE2EC] space-y-2">
                  <div className="text-xs font-semibold text-[#0F172A]">
                    Недавние запросы (повтор в 1 клик)
                  </div>
                  <ul className="space-y-2">
                    {history.map((entry) => (
                      <li
                        key={entry.id}
                        className="p-2.5 rounded bg-white border border-[#DDE2EC] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-[#102A83]">
                            {entry.requestId}
                          </div>
                          <div className="text-[#64748B]">
                            {entry.displayDate} · {entry.items.length} поз.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            restoreFromHistory(entry.id);
                            setShowHistory(false);
                          }}
                          className="h-7 px-2.5 rounded border border-[#102A83] text-[#102A83] hover:bg-[#EEF2FB] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Повторить
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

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
                    прикрепите файл спецификации (BOM).
                  </div>
                ) : (
                  <ul className="divide-y divide-[#DDE2EC] border border-[#DDE2EC] rounded-md bg-white max-h-[240px] overflow-y-auto eng-scroll">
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

                {/* Allow analogs toggle */}
                <label className="flex items-start gap-2.5 text-xs text-[#334155] p-2.5 rounded bg-[#F6F7FA] border border-[#DDE2EC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowAnalogs}
                    onChange={(e) => setAllowAnalogs(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#102A83] shrink-0"
                  />
                  <span>
                    Рассмотрю аналоги и функциональные замены при отсутствии или долгом сроке
                    поставки оригинала.
                  </span>
                </label>
              </section>

              {/* Contact form */}
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-[#DDE2EC] pt-5" noValidate>
                <h3 className="text-sm font-semibold text-[#0F172A]">Контакты для выставления КП</h3>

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
                      maxLength={12}
                      value={inn}
                      onChange={(e) => setInn(e.target.value.replace(/\D/g, '').slice(0, 12))}
                      placeholder="6671196874"
                      className={`w-full h-9 px-3 text-sm font-mono border rounded bg-white focus:outline-none ${
                        innStatus.status === 'valid_ul' || innStatus.status === 'valid_ip'
                          ? 'border-emerald-500 focus:border-emerald-600'
                          : innStatus.status === 'invalid'
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-[#C4CCDC] focus:border-[#102A83]'
                      }`}
                    />
                    {innStatus.message && (
                      <p
                        className={`mt-1 text-[11px] ${
                          innStatus.status === 'valid_ul' || innStatus.status === 'valid_ip'
                            ? 'text-emerald-700'
                            : innStatus.status === 'invalid'
                            ? 'text-red-700'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {innStatus.message}
                      </p>
                    )}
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
                    Комментарий или желаемые сроки
                  </label>
                  <textarea
                    id="rfq-comment"
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Город доставки, требования к документам или срокам"
                    className="w-full p-2.5 text-sm border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none resize-y"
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
                      className="inline-flex items-center gap-2 text-xs font-medium text-[#102A83] hover:underline cursor-pointer min-w-0"
                    >
                      <Paperclip className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {attachedFile
                          ? attachedFile.name
                          : 'Прикрепить спецификацию (XLSX, CSV, PDF, до 10 МБ)'}
                      </span>
                    </button>
                    {attachedFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setAttachedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        aria-label="Удалить файл"
                        className="text-[#64748B] hover:text-red-700 cursor-pointer shrink-0"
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

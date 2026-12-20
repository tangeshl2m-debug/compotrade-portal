import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileSpreadsheet, Plus, Upload } from 'lucide-react';
import { PRODUCTS } from '../data/products';
import { normalizeQuery } from '../utils/search';
import { useRfq } from '../context/RfqContext';
import { usePageMeta } from '../hooks/usePageMeta';

interface ParsedRow {
  partNumber: string;
  quantity: number;
  matchedSlug?: string;
  matchedTitle?: string;
  matchedVendor?: string;
}

function parseBomText(raw: string): ParsedRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const result: ParsedRow[] = [];
  for (const line of lines) {
    // Split by semicolon, tab, comma, or whitespace before trailing integer
    let part = '';
    let qty = 1;

    if (line.includes(';') || line.includes('\t')) {
      const cols = line.split(/[;\t]+/).map((c) => c.trim()).filter(Boolean);
      part = cols[0] ?? '';
      const maybeNum = parseInt((cols[1] ?? '').replace(/\D/g, ''), 10);
      if (Number.isFinite(maybeNum) && maybeNum > 0) qty = maybeNum;
    } else if (line.includes(',')) {
      const cols = line.split(',').map((c) => c.trim()).filter(Boolean);
      part = cols[0] ?? '';
      const maybeNum = parseInt((cols[1] ?? '').replace(/\D/g, ''), 10);
      if (Number.isFinite(maybeNum) && maybeNum > 0) qty = maybeNum;
    } else {
      const match = line.match(/^(.+?)\s+(\d+)(?:\s*шт\.?)?$/i);
      if (match) {
        part = match[1].trim();
        qty = parseInt(match[2], 10);
      } else {
        part = line;
      }
    }

    part = part.replace(/^["']|["']$/g, '').trim();
    if (!part) continue;

    // Skip obvious CSV headers
    if (/^(артикул|part\s*number|pn|наименование)$/i.test(part)) continue;

    const norm = normalizeQuery(part);
    const matched = PRODUCTS.find(
      (p) =>
        normalizeQuery(p.partNumber) === norm ||
        (norm.length >= 4 && normalizeQuery(p.partNumber).includes(norm))
    );

    result.push({
      partNumber: matched?.partNumber ?? part,
      quantity: qty > 0 ? qty : 1,
      matchedSlug: matched?.slug,
      matchedTitle: matched?.title,
      matchedVendor: matched?.vendorName,
    });
  }
  return result;
}

const SAMPLE_BOM = `ARS408-21; 2
DMC544; 1
L26-M33; 100
AD620BR; 50
STM32F407VGT6; 25`;

export function BomPage() {
  usePageMeta(
    'Загрузка спецификации (BOM) — ООО «Компотрейд»',
    'Отправьте спецификацию электронных компонентов в формате Excel/CSV или вставьте список партномеров для расчёта коммерческого предложения и подбора аналогов.'
  );

  const { addBulkItems, openDrawer, showToast } = useRfq();
  const [rawText, setRawText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsedRows = useMemo(() => parseBomText(rawText), [rawText]);
  const matchedCount = parsedRows.filter((r) => Boolean(r.matchedSlug)).length;

  const handleFile = async (file: File) => {
    setUploadedFileName(file.name);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (ext === 'csv' || ext === 'txt') {
      const text = await file.text();
      setRawText(text);
      showToast(`Файл ${file.name} распознан`);
    } else {
      showToast(`Файл ${file.name} выбран — прикрепите его в форме запроса КП`);
      openDrawer();
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleAddToRfq = () => {
    if (parsedRows.length === 0) return;
    addBulkItems(
      parsedRows.map((r) => ({
        partNumber: r.partNumber,
        quantity: r.quantity,
        productSlug: r.matchedSlug,
        title: r.matchedTitle ?? 'Позиция из спецификации (BOM)',
        vendorName: r.matchedVendor ?? 'Под заказ',
        isCustom: !r.matchedSlug,
      }))
    );
    openDrawer();
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium">Загрузка спецификации (BOM)</span>
      </nav>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Расчёт спецификации (BOM)
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-[72ch]">
          Вставьте список партномеров с количеством или загрузите файл CSV/TXT для автоматической
          проверки по каталогу. Файлы Excel (XLSX, XLS) и PDF можно сразу прикрепить в форме запроса
          КП.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: paste / upload */}
        <div className="lg:col-span-6 space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="bg-white border-2 border-dashed border-[#C4CCDC] hover:border-[#102A83] rounded-md p-6 text-center transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt,.xlsx,.xls,.pdf"
              onChange={handleFileInput}
              className="hidden"
            />
            <Upload className="w-7 h-7 text-[#102A83] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#0F172A]">
              Перетащите файл спецификации сюда или выберите с диска
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              CSV / TXT разбираются сразу на странице. XLSX / XLS / PDF прикрепляются к заявке.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-9 px-4 rounded bg-[#102A83] hover:bg-[#0B1E61] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Выбрать файл
              </button>
              <button
                type="button"
                onClick={openDrawer}
                className="h-9 px-4 rounded border border-[#C4CCDC] bg-white hover:bg-[#F6F7FA] text-xs font-medium text-[#0F172A] cursor-pointer"
              >
                Открыть форму с вложением
              </button>
            </div>
            {uploadedFileName && (
              <p className="mt-3 text-xs text-emerald-700 font-medium">
                Выбран файл: {uploadedFileName}
              </p>
            )}
          </div>

          <div className="bg-white border border-[#DDE2EC] rounded-md p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="bom-textarea" className="text-sm font-semibold text-[#0F172A]">
                Вставьте список артикулов
              </label>
              <button
                type="button"
                onClick={() => setRawText(SAMPLE_BOM)}
                className="text-xs text-[#102A83] hover:underline cursor-pointer"
              >
                Подставить пример
              </button>
            </div>
            <textarea
              id="bom-textarea"
              rows={9}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`ARS408-21; 2\nL26-M33; 100\nAD620BR 50`}
              className="w-full p-3 font-mono text-xs bg-[#F6F7FA] border border-[#C4CCDC] rounded focus:bg-white focus:border-[#102A83] focus:outline-none resize-y leading-relaxed"
            />
            <p className="text-xs text-[#64748B]">
              Поддерживаются разделители: точка с запятой, табуляция, запятая или пробел перед
              количеством.
            </p>
          </div>
        </div>

        {/* Right: preview */}
        <div className="lg:col-span-6 bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F1F4F9] border-b border-[#DDE2EC] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Предпросмотр перечня</h2>
              <p className="text-xs text-[#475569] tabular-nums">
                Строк: {parsedRows.length} · Совпало в каталоге: {matchedCount}
              </p>
            </div>
            <button
              type="button"
              disabled={parsedRows.length === 0}
              onClick={handleAddToRfq}
              className="h-9 px-3.5 rounded bg-[#D97706] hover:bg-[#B45309] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Перенести в запрос КП
            </button>
          </div>

          {parsedRows.length === 0 ? (
            <div className="p-8 text-sm text-[#475569]">
              Здесь появится разобранный список с автоматической проверкой артикулов по базе
              витрины. Позиции, которых нет в витрине, автоматически помечаются как «под заказ» и
              передаются в отдел продаж.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[460px] overflow-y-auto eng-scroll">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#DDE2EC] text-[#475569]">
                    <th className="py-2 px-3">Артикул</th>
                    <th className="py-2 px-3">Кол-во</th>
                    <th className="py-2 px-3">Статус проверки</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F6]">
                  {parsedRows.map((row, idx) => (
                    <tr key={`${row.partNumber}-${idx}`}>
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-semibold text-[#102A83]">
                          {row.partNumber}
                        </div>
                        {row.matchedTitle && (
                          <div className="text-[#475569] truncate max-w-[260px]">
                            {row.matchedVendor} — {row.matchedTitle}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        {row.quantity} шт.
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {row.matchedSlug ? (
                          <span className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5 font-medium">
                            <CheckCircle2 className="w-3 h-3" />В каталоге
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[#92400E] bg-[#FEF3C7] border border-amber-200 rounded px-2 py-0.5 font-medium">
                            Под заказ
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

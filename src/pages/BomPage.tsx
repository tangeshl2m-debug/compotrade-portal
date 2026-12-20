import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileSpreadsheet, Plus, Trash2, Upload } from 'lucide-react';
import { normalizeQuery } from '../utils/search';
import { useRfq } from '../context/RfqContext';
import { useContent } from '../context/ContentContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type { Product } from '../types/catalog';

interface ParsedRow {
  id: string;
  partNumber: string;
  quantity: number;
  vendorHint?: string;
  matchedSlug?: string;
  matchedTitle?: string;
  matchedVendor?: string;
}

function matchCatalogProduct(partRaw: string, catalog: Product[]) {
  const norm = normalizeQuery(partRaw);
  if (!norm) return undefined;
  return catalog.find(
    (p) =>
      normalizeQuery(p.partNumber) === norm ||
      (norm.length >= 4 && normalizeQuery(p.partNumber).includes(norm))
  );
}

function buildRow(
  partRaw: string,
  qtyRaw: number,
  catalog: Product[],
  vendorHint?: string,
  idx = 0
): ParsedRow | null {
  const part = partRaw.replace(/^["']|["']$/g, '').trim();
  if (!part) return null;
  if (/^(артикул|part\s*number|p\/?n|mpn|наименование|обозначение|код|№)$/i.test(part)) {
    return null;
  }
  const matched = matchCatalogProduct(part, catalog);
  return {
    id: `${part}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    partNumber: matched?.partNumber ?? part,
    quantity: Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.floor(qtyRaw) : 1,
    vendorHint: vendorHint?.trim() || undefined,
    matchedSlug: matched?.slug,
    matchedTitle: matched?.title,
    matchedVendor: matched?.vendorName,
  };
}

function parseBomText(raw: string, catalog: Product[]): ParsedRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const result: ParsedRow[] = [];
  lines.forEach((line, idx) => {
    let part = '';
    let qty = 1;
    let vendor: string | undefined;

    if (line.includes(';') || line.includes('\t')) {
      const cols = line.split(/[;\t]+/).map((c) => c.trim()).filter(Boolean);
      part = cols[0] ?? '';
      const maybeNum = parseInt((cols[1] ?? '').replace(/\D/g, ''), 10);
      if (Number.isFinite(maybeNum) && maybeNum > 0) {
        qty = maybeNum;
        vendor = cols[2];
      } else {
        vendor = cols[1];
        const thirdNum = parseInt((cols[2] ?? '').replace(/\D/g, ''), 10);
        if (Number.isFinite(thirdNum) && thirdNum > 0) qty = thirdNum;
      }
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

    const row = buildRow(part, qty, catalog, vendor, idx);
    if (row) result.push(row);
  });
  return result;
}

function parseExcelMatrix(matrix: unknown[][], catalog: Product[]): ParsedRow[] {
  const nonEmpty = matrix
    .map((row) => row.map((cell) => String(cell ?? '').trim()))
    .filter((row) => row.some((c) => c.length > 0));

  if (nonEmpty.length === 0) return [];

  let headerRowIdx = -1;
  let partCol = -1;
  let qtyCol = -1;
  let vendorCol = -1;

  // Detect header row among first 5 rows
  for (let r = 0; r < Math.min(5, nonEmpty.length); r++) {
    const row = nonEmpty[r];
    row.forEach((cell, c) => {
      const low = cell.toLowerCase();
      if (partCol === -1 && /(артикул|part|mpn|p\/n|обозначен|наименован|позиция|код)/.test(low)) {
        partCol = c;
      }
      if (qtyCol === -1 && /(кол-?во|количеств|qty|quant|шт\.?)/.test(low)) {
        qtyCol = c;
      }
      if (vendorCol === -1 && /(производит|бренд|vendor|brand|марка|mfg)/.test(low)) {
        vendorCol = c;
      }
    });
    if (partCol !== -1) {
      headerRowIdx = r;
      break;
    }
  }

  const startIdx = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
  const rows: ParsedRow[] = [];

  for (let r = startIdx; r < nonEmpty.length; r++) {
    const cells = nonEmpty[r];
    let pVal = '';
    let qVal = 1;
    let vVal: string | undefined;

    if (partCol >= 0) {
      pVal = cells[partCol] ?? '';
      if (qtyCol >= 0) {
        const parsedQty = parseInt((cells[qtyCol] ?? '').replace(/[^\d]/g, ''), 10);
        if (Number.isFinite(parsedQty) && parsedQty > 0) qVal = parsedQty;
      }
      if (vendorCol >= 0) {
        vVal = cells[vendorCol] || undefined;
      }
    } else {
      // Heuristic fallback: first non-pure-number cell is part, first pure integer cell after it is qty
      const pIdx = cells.findIndex((c) => c.length >= 2 && !/^\d+$/.test(c));
      if (pIdx === -1) continue;
      pVal = cells[pIdx];
      const qCell = cells.slice(pIdx + 1).find((c) => /^\d+([.,]\d+)?$/.test(c));
      if (qCell) {
        qVal = Math.max(1, Math.round(parseFloat(qCell.replace(',', '.'))));
      }
    }

    const row = buildRow(pVal, qVal, catalog, vVal, r);
    if (row) rows.push(row);
  }
  return rows;
}

const SAMPLE_BOM = `ARS408-21; 2
DMC544; 1
L26-M33; 100
AD620BR; 50
STM32F407VGT6; 25`;

export function BomPage() {
  usePageMeta(
    'Загрузка спецификации (BOM) — ООО «Компотрейд»',
    'Отправьте спецификацию электронных компонентов в формате Excel (XLSX/XLS), CSV или вставьте список партномеров для расчёта коммерческого предложения и подбора аналогов.'
  );

  const { products } = useContent();
  const { addBulkItems, openDrawer, showToast, setAttachedFile } = useRfq();
  const [rawText, setRawText] = useState('');
  const [excelRows, setExcelRows] = useState<ParsedRow[] | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const textRows = useMemo(() => parseBomText(rawText, products), [rawText, products]);
  const parsedRows = excelRows ?? textRows;
  const matchedCount = parsedRows.filter((r) => Boolean(r.matchedSlug)).length;

  const handleFile = async (file: File) => {
    setParseError(null);
    setUploadedFileName(file.name);
    setAttachedFile(file);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

    if (ext === 'csv' || ext === 'txt') {
      const text = await file.text();
      setExcelRows(null);
      setRawText(text);
      setSourceLabel(`Из файла ${file.name}`);
      showToast(`Файл ${file.name} распознан и прикреплён к запросу`);
      return;
    }

    if (ext === 'xlsx' || ext === 'xls') {
      setIsParsing(true);
      try {
        // Lazy-load SheetJS only when user drops/selects an Excel file
        const XLSX = await import('xlsx');
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          throw new Error('В книге Excel не найдено ни одного листа.');
        }
        const sheet = workbook.Sheets[firstSheetName];
        const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          defval: '',
          blankrows: false,
        });
        const rows = parseExcelMatrix(matrix, products);
        if (rows.length === 0) {
          setParseError(
            'Не удалось автоматически определить строки с артикулами. Файл прикреплён к запросу КП — отдел продаж разберёт его вручную.'
          );
          setExcelRows(null);
        } else {
          setExcelRows(rows);
          setRawText('');
          setSourceLabel(`Из листа «${firstSheetName}» (${file.name})`);
          showToast(`Распознано ${rows.length} строк из Excel`);
        }
      } catch (err) {
        setParseError(
          err instanceof Error
            ? `Ошибка чтения Excel: ${err.message}. Файл всё равно прикреплён к запросу КП.`
            : 'Не удалось прочитать файл Excel.'
        );
      } finally {
        setIsParsing(false);
      }
      return;
    }

    showToast(`Файл ${file.name} прикреплён — откройте форму запроса КП`);
    openDrawer();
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

  const updateParsedQty = (id: string, nextQty: number) => {
    const safeQty = Math.max(1, Math.floor(nextQty || 1));
    if (excelRows) {
      setExcelRows((prev) =>
        prev ? prev.map((r) => (r.id === id ? { ...r, quantity: safeQty } : r)) : null
      );
    }
  };

  const removeParsedRow = (id: string) => {
    if (excelRows) {
      setExcelRows((prev) => (prev ? prev.filter((r) => r.id !== id) : null));
    }
  };

  const handleAddToRfq = () => {
    if (parsedRows.length === 0) return;
    addBulkItems(
      parsedRows.map((r) => ({
        partNumber: r.partNumber,
        quantity: r.quantity,
        productSlug: r.matchedSlug,
        title: r.matchedTitle ?? 'Позиция из спецификации (BOM)',
        vendorName: r.matchedVendor ?? r.vendorHint ?? 'Под заказ',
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
        <p className="text-sm text-[#475569] mt-1.5 max-w-[74ch]">
          Загрузите файл Excel (.xlsx / .xls), CSV или TXT — браузер сам определит колонки
          «Артикул / Кол-во / Бренд» и проверит совпадения по каталогу. Оригинал файла также
          автоматически прикрепляется к запросу КП.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: upload & paste */}
        <div className="lg:col-span-5 space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="bg-white border-2 border-dashed border-[#C4CCDC] hover:border-[#102A83] rounded-md p-6 text-center transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.txt,.pdf"
              onChange={handleFileInput}
              className="hidden"
            />
            <Upload className="w-7 h-7 text-[#102A83] mx-auto mb-2" />
            <p className="text-sm font-medium text-[#0F172A]">
              Перетащите Excel, CSV, TXT или PDF сюда
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              Таблицы XLSX / XLS / CSV разбираются прямо в браузере без отправки на сервер.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={isParsing}
                className="h-9 px-4 rounded bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {isParsing ? 'Чтение файла...' : 'Выбрать файл'}
              </button>
              <button
                type="button"
                onClick={openDrawer}
                className="h-9 px-4 rounded border border-[#C4CCDC] bg-white hover:bg-[#F6F7FA] text-xs font-medium text-[#0F172A] cursor-pointer"
              >
                Открыть запрос КП
              </button>
            </div>
            {uploadedFileName && (
              <p className="mt-3 text-xs text-emerald-700 font-medium break-words">
                Файл прикреплён: {uploadedFileName}
              </p>
            )}
            {parseError && (
              <p className="mt-3 text-xs text-amber-800 bg-[#FEF3C7] border border-amber-200 rounded p-2 text-left">
                {parseError}
              </p>
            )}
          </div>

          <div className="bg-white border border-[#DDE2EC] rounded-md p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="bom-textarea" className="text-sm font-semibold text-[#0F172A]">
                Или вставьте список артикулов
              </label>
              <button
                type="button"
                onClick={() => {
                  setExcelRows(null);
                  setSourceLabel('Из вставленного текста');
                  setRawText(SAMPLE_BOM);
                }}
                className="text-xs text-[#102A83] hover:underline cursor-pointer"
              >
                Подставить пример
              </button>
            </div>
            <textarea
              id="bom-textarea"
              rows={8}
              value={rawText}
              onChange={(e) => {
                setExcelRows(null);
                setSourceLabel(e.target.value.trim() ? 'Из вставленного текста' : '');
                setRawText(e.target.value);
              }}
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
        <div className="lg:col-span-7 bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F1F4F9] border-b border-[#DDE2EC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Предпросмотр перечня {sourceLabel && <span className="font-normal text-[#475569]">— {sourceLabel}</span>}
              </h2>
              <p className="text-xs text-[#475569] tabular-nums">
                Строк: {parsedRows.length} · Найдено в каталоге: {matchedCount}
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
            <div className="p-8 text-sm text-[#475569] space-y-2">
              <p>
                Здесь появится разобранный список позиций с автоматической проверкой артикулов по
                каталогу.
              </p>
              <p className="text-xs text-[#64748B]">
                Позиции, которых нет на витрине, автоматически помечаются как «под заказ» и уходят
                в отдел продаж вместе с прикреплённым файлом.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto eng-scroll">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#DDE2EC] text-[#475569]">
                    <th className="py-2 px-3">Артикул / Позиция</th>
                    <th className="py-2 px-3 w-[100px]">Кол-во</th>
                    <th className="py-2 px-3 w-[125px]">Статус</th>
                    {excelRows && <th className="py-2 px-2 w-[40px]" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F6]">
                  {parsedRows.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-semibold text-[#102A83]">
                          {row.partNumber}
                        </div>
                        {row.matchedTitle ? (
                          <div className="text-[#475569] truncate max-w-[300px]">
                            {row.matchedVendor} — {row.matchedTitle}
                          </div>
                        ) : row.vendorHint ? (
                          <div className="text-[#64748B]">{row.vendorHint}</div>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {excelRows ? (
                          <input
                            type="number"
                            min={1}
                            value={row.quantity}
                            onChange={(e) => updateParsedQty(row.id, parseInt(e.target.value, 10))}
                            aria-label={`Количество для ${row.partNumber}`}
                            className="w-16 h-7 px-1.5 font-mono tabular-nums border border-[#C4CCDC] rounded bg-white"
                          />
                        ) : (
                          <span className="font-mono tabular-nums">{row.quantity} шт.</span>
                        )}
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
                      {excelRows && (
                        <td className="py-2.5 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeParsedRow(row.id)}
                            aria-label={`Убрать ${row.partNumber}`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded text-[#64748B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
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

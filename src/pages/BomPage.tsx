import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardList, Plus, Trash2 } from 'lucide-react';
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

function parseListText(raw: string, catalog: Product[]): ParsedRow[] {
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

    part = part.replace(/^["']|["']$/g, '').trim();
    if (!part) return;
    if (/^(артикул|part\s*number|p\/?n|mpn|наименование|обозначение|код|№)$/i.test(part)) {
      return;
    }

    const matched = matchCatalogProduct(part, catalog);
    result.push({
      id: `${idx}-${part}`,
      partNumber: matched?.partNumber ?? part,
      quantity: Number.isFinite(qty) && qty > 0 ? Math.floor(qty) : 1,
      vendorHint: vendor?.trim() || undefined,
      matchedSlug: matched?.slug,
      matchedTitle: matched?.title,
      matchedVendor: matched?.vendorName,
    });
  });

  return result;
}

const SAMPLE_LIST = `ARS408-21; 2
DMC544; 1
L26-M33; 100
AD620BR; 50
STM32F407VGT6; 25`;

/**
 * Публичный заказ по текстовому списку артикулов.
 * Загрузка файлов на сайт для обычных пользователей полностью отключена.
 */
export function BomPage() {
  usePageMeta(
    'Заказ по списку артикулов — ООО «Компотрейд»',
    'Вставьте список нужных артикулов и количеств для автоматической проверки наличия в каталоге и оформления единого запроса коммерческого предложения.'
  );

  const { products, company } = useContent();
  const { addBulkItems, openDrawer } = useRfq();
  const [rawText, setRawText] = useState('');
  const [qtyOverrides, setQtyOverrides] = useState<Record<string, number>>({});
  const [removedIds, setRemovedIds] = useState<Record<string, boolean>>({});

  const parsedRows = useMemo(() => {
    return parseListText(rawText, products)
      .filter((r) => !removedIds[r.id])
      .map((r) => ({
        ...r,
        quantity: qtyOverrides[r.id] ?? r.quantity,
      }));
  }, [rawText, products, qtyOverrides, removedIds]);

  const matchedCount = parsedRows.filter((r) => Boolean(r.matchedSlug)).length;

  const handleTextChange = (value: string) => {
    setRawText(value);
    setQtyOverrides({});
    setRemovedIds({});
  };

  const handleAddToRfq = () => {
    if (parsedRows.length === 0) return;
    addBulkItems(
      parsedRows.map((r) => ({
        partNumber: r.partNumber,
        quantity: r.quantity,
        productSlug: r.matchedSlug,
        title: r.matchedTitle ?? 'Позиция из списка заказа',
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
        <span className="text-[#0F172A] font-medium">Заказ по списку артикулов</span>
      </nav>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Быстрый заказ по списку артикулов
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-[74ch]">
          Вставьте перечень нужных компонентов с количеством в текстовое поле — система проверит
          позиции по каталогу и соберёт единый запрос коммерческого предложения.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: text input */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="quick-order-textarea" className="text-sm font-semibold text-[#0F172A] inline-flex items-center gap-1.5">
                <ClipboardList className="w-4 h-4 text-[#102A83]" />
                Список артикулов и количеств
              </label>
              <button
                type="button"
                onClick={() => handleTextChange(SAMPLE_LIST)}
                className="text-xs text-[#102A83] hover:underline cursor-pointer"
              >
                Подставить пример
              </button>
            </div>
            <textarea
              id="quick-order-textarea"
              rows={10}
              value={rawText}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder={`ARS408-21; 2\nL26-M33; 100\nAD620BR 50`}
              className="w-full p-3 font-mono text-xs bg-[#F6F7FA] border border-[#C4CCDC] rounded focus:bg-white focus:border-[#102A83] focus:outline-none resize-y leading-relaxed"
            />
            <p className="text-xs text-[#64748B] leading-relaxed">
              Каждая позиция с новой строки. Поддерживаются разделители: точка с запятой, табуляция,
              запятая или пробел перед количеством.
            </p>
          </div>

          <div className="bg-[#EEF2FB]/70 border border-[#DDE2EC] rounded-md p-4 text-xs text-[#334155] leading-relaxed">
            Если у вас объёмная спецификация в файле, вы можете отправить её напрямую в отдел
            продаж на электронную почту{' '}
            <a href={`mailto:${company.email}`} className="font-semibold text-[#102A83] hover:underline">
              {company.email}
            </a>
            .
          </div>
        </div>

        {/* Right: preview */}
        <div className="lg:col-span-7 bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#F1F4F9] border-b border-[#DDE2EC] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Предпросмотр заказа</h2>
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
                Здесь появится разобранный перечень с автоматической проверкой артикулов по
                каталогу.
              </p>
              <p className="text-xs text-[#64748B]">
                Позиции, которых нет на витрине, автоматически помечаются как «под заказ» и
                передаются в отдел продаж для расчёта сроков и цены.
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
                    <th className="py-2 px-2 w-[40px]" />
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
                        <input
                          type="number"
                          min={1}
                          value={row.quantity}
                          onChange={(e) => {
                            const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                            setQtyOverrides((prev) => ({ ...prev, [row.id]: val }));
                          }}
                          aria-label={`Количество для ${row.partNumber}`}
                          className="w-16 h-7 px-1.5 font-mono tabular-nums border border-[#C4CCDC] rounded bg-white"
                        />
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
                      <td className="py-2.5 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => setRemovedIds((prev) => ({ ...prev, [row.id]: true }))}
                          aria-label={`Убрать ${row.partNumber}`}
                          className="w-7 h-7 inline-flex items-center justify-center rounded text-[#64748B] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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

import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Product } from '../../types/catalog';
import { CATEGORIES } from '../../data/categories';
import { useContent } from '../../context/ContentContext';
import { compressImageToDataUrl, slugifyRu } from '../../utils/slug';
import { resolveAssetUrl } from '../../utils/assets';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

interface AdminProductsTabProps {
  mode: 'cloud' | 'server' | 'static';
  csrfToken: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

interface SpecRow {
  key: string;
  value: string;
}

export function AdminProductsTab({ mode, csrfToken, onNotify }: AdminProductsTabProps) {
  const { products, vendors, upsertProduct, deleteProduct, bulkUpsertProducts } = useContent();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [specRows, setSpecRows] = useState<SpecRow[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter && p.categorySlug !== catFilter) return false;
      if (
        q &&
        !p.partNumber.toLowerCase().includes(q) &&
        !p.title.toLowerCase().includes(q) &&
        !p.vendorName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, search, catFilter]);

  const startNew = () => {
    const defaultCat = CATEGORIES[0];
    setIsNew(true);
    setEditing({
      slug: '',
      partNumber: '',
      title: '',
      categorySlug: defaultCat.slug,
      subcategorySlug: defaultCat.subcategories[0]?.slug ?? '',
      vendorName: '',
      availabilityType: 'on_order',
      summary: '',
      specs: {},
      featured: false,
    });
    setSpecRows([{ key: '', value: '' }]);
  };

  const startEdit = (p: Product) => {
    setIsNew(false);
    setEditing({ ...p });
    const rows = Object.entries(p.specs).map(([key, value]) => ({ key, value }));
    setSpecRows(rows.length > 0 ? rows : [{ key: '', value: '' }]);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.partNumber.trim() || !editing.title.trim() || !editing.vendorName.trim()) {
      onNotify('Заполните обязательные поля: Артикул, Наименование и Производитель.', true);
      return;
    }

    const slug =
      editing.slug.trim() ||
      slugifyRu(`${editing.vendorName}-${editing.partNumber}`) ||
      `item-${Date.now()}`;

    const specs: Record<string, string> = {};
    for (const row of specRows) {
      const k = row.key.trim();
      const v = row.value.trim();
      if (k && v) specs[k] = v;
    }

    upsertProduct({
      ...editing,
      slug,
      partNumber: editing.partNumber.trim(),
      title: editing.title.trim(),
      vendorName: editing.vendorName.trim(),
      summary: editing.summary.trim() || editing.title.trim(),
      specs,
      stockCount:
        editing.availabilityType === 'in_stock' && Number.isFinite(editing.stockCount)
          ? editing.stockCount
          : undefined,
      leadTime: editing.leadTime?.trim() || undefined,
      packMultiple:
        typeof editing.packMultiple === 'number' && editing.packMultiple > 0
          ? editing.packMultiple
          : undefined,
      honestSign: Boolean(editing.honestSign) || undefined,
    });

    onNotify(isNew ? `Товар «${editing.partNumber}» добавлен.` : `Товар «${editing.partNumber}» обновлён.`);
    setEditing(null);
  };

  const handleUploadAsset = async (file: File, kind: 'image' | 'pdf') => {
    if (!editing) return;
    setIsUploading(true);
    try {
      if (mode === 'cloud' && isSupabaseConfigured) {
        const ext = (file.name.split('.').pop() || (kind === 'pdf' ? 'pdf' : 'jpg')).toLowerCase();
        const folder = kind === 'pdf' ? 'docs' : 'images';
        const objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('catalog-media')
          .upload(objectPath, file, {
            cacheControl: '31536000',
            upsert: false,
            contentType: file.type || (kind === 'pdf' ? 'application/pdf' : 'image/jpeg'),
          });
        if (uploadErr) {
          throw new Error(uploadErr.message);
        }
        const { data: pub } = supabase.storage.from('catalog-media').getPublicUrl(objectPath);
        if (kind === 'image') {
          setEditing({ ...editing, imageUrl: pub.publicUrl });
        } else {
          setEditing({ ...editing, datasheetUrl: pub.publicUrl });
        }
        onNotify('Файл загружен в облачное хранилище и доступен с любых устройств.');
        return;
      }

      if (mode === 'server') {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/admin.php?action=upload', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'X-CSRF-Token': csrfToken },
          body: fd,
        });
        const data = (await res.json()) as { ok?: boolean; url?: string; message?: string };
        if (!res.ok || !data.ok || !data.url) {
          throw new Error(data.message ?? 'Ошибка загрузки файла.');
        }
        if (kind === 'image') {
          setEditing({ ...editing, imageUrl: data.url });
        } else {
          setEditing({ ...editing, datasheetUrl: data.url });
        }
        onNotify(`Файл загружен: ${data.url}`);
      } else {
        if (kind === 'image') {
          const dataUrl = await compressImageToDataUrl(file);
          setEditing({ ...editing, imageUrl: dataUrl });
          onNotify('Фото сжато и добавлено (в демо-режиме хранится в браузере).');
        } else {
          onNotify('В демо-режиме для PDF укажите прямую ссылку URL. На PHP-сервере поддерживается загрузка файла.', true);
        }
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Ошибка обработки файла.', true);
    } finally {
      setIsUploading(false);
    }
  };

  const handleBulkImport = async (file: File) => {
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rows.length === 0) {
        onNotify('Таблица пуста.', true);
        return;
      }

      const imported: Product[] = [];
      for (const row of rows) {
        const vals = Object.entries(row);
        const pick = (patterns: RegExp) => {
          const found = vals.find(([k]) => patterns.test(k.toLowerCase()));
          return found ? String(found[1]).trim() : '';
        };
        const partNumber = pick(/(артикул|part|mpn|sku)/);
        const title = pick(/(наименован|назван|title|name)/) || partNumber;
        const vendorName = pick(/(производит|бренд|vendor|brand)/) || 'Не указан';
        if (!partNumber) continue;
        const stockRaw = parseInt(pick(/(остаток|наличи|stock|кол-?во|qty)/).replace(/\D/g, ''), 10);
        const moqRaw = parseInt(pick(/(moq|кратн|мин)/).replace(/\D/g, ''), 10);
        const summary = pick(/(описан|summary|desc)/) || title;
        const catHint = pick(/(категор|раздел|cat)/).toLowerCase();
        const cat =
          CATEGORIES.find(
            (c) => c.slug === catHint || c.shortName.toLowerCase().includes(catHint)
          ) ?? CATEGORIES[4];

        imported.push({
          slug: slugifyRu(`${vendorName}-${partNumber}`),
          partNumber,
          title,
          vendorName,
          categorySlug: cat.slug,
          subcategorySlug: cat.subcategories[0]?.slug ?? '',
          availabilityType: Number.isFinite(stockRaw) && stockRaw > 0 ? 'in_stock' : 'on_order',
          stockCount: Number.isFinite(stockRaw) && stockRaw > 0 ? stockRaw : undefined,
          moq: Number.isFinite(moqRaw) && moqRaw > 0 ? moqRaw : undefined,
          summary,
          specs: {},
          featured: false,
        });
      }

      const count = bulkUpsertProducts(imported);
      onNotify(`Импортировано/обновлено товаров из файла: ${count}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Ошибка импорта Excel.', true);
    }
  };

  const activeCategoryObj = editing
    ? CATEGORIES.find((c) => c.slug === editing.categorySlug)
    : undefined;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#DDE2EC] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex items-center flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по артикулу, названию, бренду"
              className="w-full h-9 pl-9 pr-3 text-sm bg-[#F6F7FA] border border-[#C4CCDC] rounded focus:bg-white focus:border-[#102A83] focus:outline-none"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-9 px-2.5 text-sm border border-[#C4CCDC] rounded bg-white"
          >
            <option value="">Все разделы ({products.length})</option>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.shortName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleBulkImport(f);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            className="h-9 px-3 rounded border border-[#C4CCDC] bg-white hover:bg-[#F6F7FA] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#102A83]" />
            Импорт Excel/CSV
          </button>
          <button
            type="button"
            onClick={startNew}
            className="h-9 px-3.5 rounded bg-[#102A83] hover:bg-[#0B1E61] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Добавить товар
          </button>
        </div>
      </div>

      {/* Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-md border border-[#C4CCDC] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-[#DDE2EC] bg-[#F6F7FA] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {isNew ? 'Новый товар' : `Редактирование: ${editing.partNumber}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="w-8 h-8 rounded hover:bg-[#E2E8F0] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto eng-scroll p-5 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Артикул (Part Number) <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editing.partNumber}
                    onChange={(e) => setEditing({ ...editing, partNumber: e.target.value })}
                    className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Производитель <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    list="admin-vendors-list"
                    required
                    value={editing.vendorName}
                    onChange={(e) => setEditing({ ...editing, vendorName: e.target.value })}
                    className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                  />
                  <datalist id="admin-vendors-list">
                    {vendors.map((v) => (
                      <option key={v.slug} value={v.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Наименование <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Раздел</label>
                  <select
                    value={editing.categorySlug}
                    onChange={(e) => {
                      const nextCat = CATEGORIES.find((c) => c.slug === e.target.value);
                      setEditing({
                        ...editing,
                        categorySlug: e.target.value,
                        subcategorySlug: nextCat?.subcategories[0]?.slug ?? '',
                      });
                    }}
                    className="w-full h-9 px-2.5 border border-[#C4CCDC] rounded bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Подраздел</label>
                  <select
                    value={editing.subcategorySlug}
                    onChange={(e) => setEditing({ ...editing, subcategorySlug: e.target.value })}
                    className="w-full h-9 px-2.5 border border-[#C4CCDC] rounded bg-white"
                  >
                    {(activeCategoryObj?.subcategories ?? []).map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Статус</label>
                  <select
                    value={editing.availabilityType}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        availabilityType: e.target.value as Product['availabilityType'],
                      })
                    }
                    className="w-full h-9 px-2.5 border border-[#C4CCDC] rounded bg-white"
                  >
                    <option value="on_order">Под заказ</option>
                    <option value="in_stock">В наличии</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Остаток, шт.</label>
                  <input
                    type="number"
                    min={0}
                    disabled={editing.availabilityType !== 'in_stock'}
                    value={editing.stockCount ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        stockCount: e.target.value ? parseInt(e.target.value, 10) : undefined,
                      })
                    }
                    className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded disabled:bg-[#F1F5F9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">MOQ, шт.</label>
                  <input
                    type="number"
                    min={1}
                    value={editing.moq ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        moq: e.target.value ? parseInt(e.target.value, 10) : undefined,
                      })
                    }
                    className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Срок поставки
                  </label>
                  <input
                    type="text"
                    value={editing.leadTime ?? ''}
                    onChange={(e) => setEditing({ ...editing, leadTime: e.target.value })}
                    placeholder="Напр. 1–2 р. дн. или 2–3 недели"
                    className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Кратность упаковки, шт.
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editing.packMultiple ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        packMultiple: e.target.value ? parseInt(e.target.value, 10) : undefined,
                      })
                    }
                    placeholder="Напр. 10 или 100"
                    className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.featured)}
                    onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                    className="w-4 h-4 rounded accent-[#102A83]"
                  />
                  Показывать в «Востребованные позиции» на главной
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.honestSign)}
                    onChange={(e) => setEditing({ ...editing, honestSign: e.target.checked })}
                    className="w-4 h-4 rounded accent-[#0F766E]"
                  />
                  Маркировка «Честный знак»
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Описание</label>
                <textarea
                  rows={3}
                  value={editing.summary}
                  onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                  className="w-full p-2.5 border border-[#C4CCDC] rounded resize-y"
                />
              </div>

              {/* Image & PDF */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Фото товара (URL или загрузка)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={editing.imageUrl ?? ''}
                      onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                      placeholder="https://... или images/products/..."
                      className="flex-1 min-w-0 h-9 px-2.5 text-xs border border-[#C4CCDC] rounded"
                    />
                    <input
                      ref={imgInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadAsset(f, 'image');
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => imgInputRef.current?.click()}
                      className="h-9 px-2.5 rounded border border-[#C4CCDC] hover:bg-[#F6F7FA] inline-flex items-center cursor-pointer"
                      title="Загрузить фото"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#102A83]" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    Даташит PDF (URL или загрузка)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={editing.datasheetUrl ?? ''}
                      onChange={(e) => setEditing({ ...editing, datasheetUrl: e.target.value })}
                      placeholder="https://.../datasheet.pdf"
                      className="flex-1 min-w-0 h-9 px-2.5 text-xs border border-[#C4CCDC] rounded"
                    />
                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept=".pdf"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadAsset(f, 'pdf');
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => pdfInputRef.current?.click()}
                      className="h-9 px-2.5 rounded border border-[#C4CCDC] hover:bg-[#F6F7FA] inline-flex items-center cursor-pointer"
                      title="Загрузить PDF"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#102A83]" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Dynamic Specs */}
              <div className="space-y-2 border-t border-[#EEF1F6] pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    Технические характеристики
                  </span>
                  <button
                    type="button"
                    onClick={() => setSpecRows((prev) => [...prev, { key: '', value: '' }])}
                    className="text-xs text-[#102A83] hover:underline cursor-pointer"
                  >
                    + Добавить параметр
                  </button>
                </div>
                {specRows.map((row, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={row.key}
                      onChange={(e) =>
                        setSpecRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                        )
                      }
                      placeholder="Название (напр. Напряжение)"
                      className="flex-1 h-8 px-2.5 text-xs border border-[#C4CCDC] rounded"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) =>
                        setSpecRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                        )
                      }
                      placeholder="Значение (напр. 12–24 В)"
                      className="flex-1 h-8 px-2.5 text-xs font-mono border border-[#C4CCDC] rounded"
                    />
                    <button
                      type="button"
                      onClick={() => setSpecRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="w-8 h-8 rounded text-[#64748B] hover:text-red-700 hover:bg-red-50 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#DDE2EC] bg-[#F6F7FA] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-9 px-4 rounded border border-[#C4CCDC] bg-white text-xs font-medium cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded bg-[#102A83] hover:bg-[#0B1E61] text-white text-xs font-semibold cursor-pointer"
              >
                {isNew ? 'Создать товар' : 'Сохранить изменения'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Product list table */}
      <div className="bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
        <div className="overflow-x-auto eng-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F1F4F9] border-b border-[#DDE2EC] text-[#475569]">
                <th className="py-2.5 px-3">Артикул / Бренд</th>
                <th className="py-2.5 px-3">Наименование</th>
                <th className="py-2.5 px-3">Раздел</th>
                <th className="py-2.5 px-3">Статус</th>
                <th className="py-2.5 px-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6]">
              {filtered.map((p) => {
                const img = resolveAssetUrl(p.imageUrl);
                return (
                  <tr key={p.slug} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {img && (
                          <img src={img} alt="" className="w-8 h-8 object-contain border border-[#E2E8F0] rounded bg-white p-0.5" />
                        )}
                        <div>
                          <div className="font-mono font-semibold text-[#102A83]">{p.partNumber}</div>
                          <div className="text-[#64748B]">{p.vendorName}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 max-w-[280px] truncate">{p.title}</td>
                    <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap">
                      {CATEGORIES.find((c) => c.slug === p.categorySlug)?.shortName ?? p.categorySlug}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {p.availabilityType === 'in_stock' ? (
                        <span className="text-emerald-800 font-medium">
                          В наличии{p.stockCount ? ` (${p.stockCount})` : ''}
                        </span>
                      ) : (
                        <span className="text-[#92400E] font-medium">Под заказ</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="w-7 h-7 rounded hover:bg-[#EEF2FB] text-[#102A83] inline-flex items-center justify-center cursor-pointer mr-1"
                        title="Редактировать"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Удалить товар «${p.partNumber}»?`)) {
                            deleteProduct(p.slug);
                            onNotify(`Товар «${p.partNumber}» удалён.`);
                          }
                        }}
                        className="w-7 h-7 rounded hover:bg-red-50 text-[#64748B] hover:text-red-700 inline-flex items-center justify-center cursor-pointer"
                        title="Удалить"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

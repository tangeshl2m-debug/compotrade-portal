import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react';
import type { Vendor } from '../../types/catalog';
import { CATEGORIES } from '../../data/categories';
import { useContent } from '../../context/ContentContext';
import { slugifyRu } from '../../utils/slug';

interface AdminVendorsTabProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminVendorsTab({ onNotify }: AdminVendorsTabProps) {
  const { vendors, upsertVendor, deleteVendor } = useContent();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [isNew, setIsNew] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter(
      (v) => !q || v.name.toLowerCase().includes(q) || (v.specialization ?? '').toLowerCase().includes(q)
    );
  }, [vendors, search]);

  const startNew = () => {
    setIsNew(true);
    setEditing({
      slug: '',
      name: '',
      country: '',
      specialization: '',
      featured: false,
      categorySlugs: [],
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) {
      onNotify('Введите название производителя.', true);
      return;
    }
    const slug = editing.slug.trim() || slugifyRu(editing.name);
    upsertVendor({
      ...editing,
      slug,
      name: editing.name.trim(),
      country: editing.country?.trim() || undefined,
      specialization: editing.specialization?.trim() || undefined,
    });
    onNotify(isNew ? `Бренд «${editing.name}» добавлен.` : `Бренд «${editing.name}» обновлён.`);
    setEditing(null);
  };

  const toggleCat = (slug: string) => {
    if (!editing) return;
    const exists = editing.categorySlugs.includes(slug);
    setEditing({
      ...editing,
      categorySlugs: exists
        ? editing.categorySlugs.filter((s) => s !== slug)
        : [...editing.categorySlugs, slug],
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#DDE2EC] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex items-center flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Поиск среди ${vendors.length} брендов`}
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F6F7FA] border border-[#C4CCDC] rounded focus:bg-white focus:border-[#102A83] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={startNew}
          className="h-9 px-3.5 rounded bg-[#102A83] hover:bg-[#0B1E61] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Добавить бренд
        </button>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-md border border-[#C4CCDC] shadow-xl w-full max-w-lg"
          >
            <div className="px-5 py-3.5 border-b border-[#DDE2EC] bg-[#F6F7FA] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {isNew ? 'Новый производитель' : `Редактирование: ${editing.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="w-8 h-8 rounded hover:bg-[#E2E8F0] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Название <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Страна</label>
                  <input
                    type="text"
                    value={editing.country ?? ''}
                    onChange={(e) => setEditing({ ...editing, country: e.target.value })}
                    className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Специализация</label>
                  <input
                    type="text"
                    value={editing.specialization ?? ''}
                    onChange={(e) => setEditing({ ...editing, specialization: e.target.value })}
                    className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.featured}
                  onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#102A83]"
                />
                Ключевой партнёр (показывать на главной странице)
              </label>
              <div>
                <span className="block text-xs font-medium text-[#334155] mb-1.5">Направления каталога</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {CATEGORIES.map((c) => (
                    <label key={c.slug} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editing.categorySlugs.includes(c.slug)}
                        onChange={() => toggleCat(c.slug)}
                        className="w-3.5 h-3.5 accent-[#102A83]"
                      />
                      {c.shortName}
                    </label>
                  ))}
                </div>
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
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto eng-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F1F4F9] border-b border-[#DDE2EC] text-[#475569]">
                <th className="py-2 px-3">Бренд</th>
                <th className="py-2 px-3">Страна</th>
                <th className="py-2 px-3">Специализация</th>
                <th className="py-2 px-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6]">
              {filtered.map((v) => (
                <tr key={v.slug} className="hover:bg-[#F8FAFC]">
                  <td className="py-2 px-3 font-semibold text-[#0F172A] whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      {v.featured && <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />}
                      {v.name}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-[#475569]">{v.country ?? '—'}</td>
                  <td className="py-2 px-3 text-[#475569] truncate max-w-[260px]">
                    {v.specialization ?? '—'}
                  </td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNew(false);
                        setEditing({ ...v });
                      }}
                      className="w-7 h-7 rounded hover:bg-[#EEF2FB] text-[#102A83] inline-flex items-center justify-center cursor-pointer mr-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Удалить производителя «${v.name}»?`)) {
                          deleteVendor(v.slug);
                          onNotify(`Бренд «${v.name}» удалён.`);
                        }
                      }}
                      className="w-7 h-7 rounded hover:bg-red-50 text-[#64748B] hover:text-red-700 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

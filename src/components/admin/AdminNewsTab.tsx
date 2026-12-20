import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import type { NewsItem } from '../../types/catalog';
import { CATEGORIES } from '../../data/categories';
import { useContent } from '../../context/ContentContext';
import { formatIsoDateRu, slugifyRu } from '../../utils/slug';

interface AdminNewsTabProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminNewsTab({ onNotify }: AdminNewsTabProps) {
  const { news, vendors, upsertNews, deleteNews } = useContent();
  const [editing, setEditing] = useState<NewsItem | null>(null);
  const [bodyText, setBodyText] = useState('');
  const [isNew, setIsNew] = useState(false);

  const startNew = () => {
    const today = new Date().toISOString().slice(0, 10);
    setIsNew(true);
    setEditing({
      id: '',
      date: today,
      displayDate: formatIsoDateRu(today),
      title: '',
      tag: 'Новость',
      summary: '',
      body: [],
    });
    setBodyText('');
  };

  const startEdit = (item: NewsItem) => {
    setIsNew(false);
    setEditing({ ...item });
    setBodyText(item.body.join('\n\n'));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.title.trim() || !editing.summary.trim()) {
      onNotify('Заполните заголовок и краткий анонс новости.', true);
      return;
    }
    const id = editing.id.trim() || `${slugifyRu(editing.title).slice(0, 40)}-${editing.date}`;
    const paragraphs = bodyText
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    upsertNews({
      ...editing,
      id,
      displayDate: formatIsoDateRu(editing.date),
      title: editing.title.trim(),
      tag: editing.tag.trim() || 'Новость',
      summary: editing.summary.trim(),
      body: paragraphs.length > 0 ? paragraphs : [editing.summary.trim()],
      relatedVendor: editing.relatedVendor?.trim() || undefined,
      relatedCategorySlug: editing.relatedCategorySlug || undefined,
      externalPdfUrl: editing.externalPdfUrl?.trim() || undefined,
    });
    onNotify(isNew ? 'Новость опубликована.' : 'Новость обновлена.');
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#DDE2EC] rounded-md p-4 flex items-center justify-between gap-3">
        <p className="text-sm text-[#475569]">
          Всего публикаций: <strong className="text-[#0F172A] tabular-nums">{news.length}</strong>.
          Свежие автоматически попадают на главную страницу.
        </p>
        <button
          type="button"
          onClick={startNew}
          className="h-9 px-3.5 rounded bg-[#102A83] hover:bg-[#0B1E61] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Добавить новость
        </button>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-md border border-[#C4CCDC] shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-[#DDE2EC] bg-[#F6F7FA] flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {isNew ? 'Новая публикация' : 'Редактирование новости'}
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
                  <label className="block text-xs font-medium text-[#334155] mb-1">Дата публикации</label>
                  <input
                    type="date"
                    required
                    value={editing.date}
                    onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                    className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Тег / метка</label>
                  <input
                    type="text"
                    value={editing.tag}
                    onChange={(e) => setEditing({ ...editing, tag: e.target.value })}
                    placeholder="Новое направление"
                    className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Заголовок <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Краткий анонс <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={editing.summary}
                  onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                  className="w-full p-2.5 border border-[#C4CCDC] rounded resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Полный текст (каждый абзац с новой строки)
                </label>
                <textarea
                  rows={5}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="w-full p-2.5 border border-[#C4CCDC] rounded resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Связанный бренд</label>
                  <input
                    type="text"
                    list="news-vendors-list"
                    value={editing.relatedVendor ?? ''}
                    onChange={(e) => setEditing({ ...editing, relatedVendor: e.target.value })}
                    className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                  />
                  <datalist id="news-vendors-list">
                    {vendors.map((v) => (
                      <option key={v.slug} value={v.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Связанный раздел</label>
                  <select
                    value={editing.relatedCategorySlug ?? ''}
                    onChange={(e) => setEditing({ ...editing, relatedCategorySlug: e.target.value })}
                    className="w-full h-9 px-2.5 border border-[#C4CCDC] rounded bg-white"
                  >
                    <option value="">Не привязывать</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.shortName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Ссылка на PDF (необязательно)</label>
                <input
                  type="url"
                  value={editing.externalPdfUrl ?? ''}
                  onChange={(e) => setEditing({ ...editing, externalPdfUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
                />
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
                {isNew ? 'Опубликовать' : 'Сохранить'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-2.5">
        {news.map((item) => (
          <div
            key={item.id}
            className="bg-white border border-[#DDE2EC] rounded-md p-4 flex items-start justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span className="font-mono">{item.displayDate}</span>
                <span className="px-2 py-0.5 rounded bg-[#EEF2FB] text-[#102A83] font-medium">
                  {item.tag}
                </span>
              </div>
              <div className="mt-1 text-sm font-semibold text-[#0F172A]">{item.title}</div>
              <div className="mt-1 text-xs text-[#475569] line-clamp-2">{item.summary}</div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => startEdit(item)}
                className="w-8 h-8 rounded hover:bg-[#EEF2FB] text-[#102A83] inline-flex items-center justify-center cursor-pointer"
                title="Редактировать"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Удалить новость «${item.title}»?`)) {
                    deleteNews(item.id);
                    onNotify('Новость удалена.');
                  }
                }}
                className="w-8 h-8 rounded hover:bg-red-50 text-[#64748B] hover:text-red-700 inline-flex items-center justify-center cursor-pointer"
                title="Удалить"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

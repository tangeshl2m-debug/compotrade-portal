import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { usePageMeta } from '../hooks/usePageMeta';

export function NewsPage() {
  const { news: NEWS_ITEMS } = useContent();
  usePageMeta(
    'Новости и новинки поставок — ООО «Компотрейд»',
    'Актуальные новости поставок, новые бренды и линейки электронных компонентов: Lano Photonics, GFUVE, Taitien Electronics.'
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium">Новости</span>
      </nav>

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">Новости и новинки поставок</h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-[68ch]">
          Публикации отсортированы строго от новых к ранним. Устаревшие анонсы выставок перенесены в
          архив и не отображаются на витрине.
        </p>
      </div>

      <div className="space-y-4 max-w-[920px]">
        {NEWS_ITEMS.map((item) => (
          <article
            key={item.id}
            className="bg-white border border-[#DDE2EC] rounded-md p-6 space-y-3"
          >
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <time dateTime={item.date} className="font-mono text-[#64748B] tabular-nums">
                {item.displayDate}
              </time>
              <span className="px-2 py-0.5 rounded bg-[#EEF2FB] text-[#102A83] font-medium">
                {item.tag}
              </span>
            </div>

            <h2 className="text-xl font-bold text-[#0F172A] leading-snug">{item.title}</h2>
            <p className="text-sm font-medium text-[#334155] leading-relaxed">{item.summary}</p>
            <div className="space-y-2 text-sm text-[#475569] leading-relaxed">
              {item.body.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="pt-3 border-t border-[#EEF1F6] flex flex-wrap items-center gap-4 text-xs">
              {item.relatedVendor && (
                <Link
                  to={`/catalog?vendor=${encodeURIComponent(item.relatedVendor)}`}
                  className="font-semibold text-[#102A83] hover:underline"
                >
                  Продукция {item.relatedVendor} в каталоге
                </Link>
              )}
              {item.relatedCategorySlug && (
                <Link
                  to={`/catalog/${item.relatedCategorySlug}`}
                  className="text-[#475569] hover:text-[#102A83] hover:underline"
                >
                  Перейти в раздел
                </Link>
              )}
              {item.externalPdfUrl && (
                <a
                  href={item.externalPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#102A83] hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Технический лист (PDF)
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

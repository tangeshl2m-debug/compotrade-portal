import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, FileText, Plus, ShieldCheck, Truck } from 'lucide-react';
import { getProductBySlug, PRODUCTS } from '../data/products';
import { getCategoryBySlug, getSubcategoryName } from '../data/categories';
import { usePageMeta } from '../hooks/usePageMeta';
import { useRfq } from '../context/RfqContext';
import { formatRuNumber } from '../utils/search';
import { ProductMobileCard } from '../components/ProductRowCard';

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const product = slug ? getProductBySlug(slug) : undefined;
  const { addProduct, openDrawer } = useRfq();
  const [qty, setQty] = useState<string>(String(product?.moq ?? 1));
  const [copied, setCopied] = useState(false);

  usePageMeta(
    product
      ? `${product.partNumber} (${product.vendorName}) — ${product.title} | ООО «Компотрейд»`
      : 'Позиция не найдена — ООО «Компотрейд»',
    product ? product.summary : 'Запрошенный товар не найден в витрине каталога ООО «Компотрейд».'
  );

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#DDE2EC] rounded-md p-8 max-w-xl">
          <h1 className="text-2xl font-bold text-[#0F172A]">Позиция не найдена</h1>
          <p className="text-sm text-[#475569] mt-2">
            Возможно, артикул был перемещён или поставляется только под заказ. Воспользуйтесь
            поиском по каталогу или оформите запрос по спецификации.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/catalog"
              className="h-10 px-4 rounded-md bg-[#102A83] text-white text-sm font-medium inline-flex items-center"
            >
              Перейти в каталог
            </Link>
            <Link
              to="/bom"
              className="h-10 px-4 rounded-md border border-[#C4CCDC] text-sm font-medium text-[#0F172A] inline-flex items-center"
            >
              Загрузить спецификацию
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const category = getCategoryBySlug(product.categorySlug);
  const subName = getSubcategoryName(product.categorySlug, product.subcategorySlug);
  const related = PRODUCTS.filter(
    (p) =>
      p.slug !== product.slug &&
      (p.categorySlug === product.categorySlug || p.vendorName === product.vendorName)
  ).slice(0, 3);

  const parsedQty = Math.max(1, parseInt(qty, 10) || 1);

  const handleCopyPart = async () => {
    try {
      await navigator.clipboard.writeText(product.partNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Breadcrumbs */}
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex flex-wrap items-center gap-1.5">
        <Link to="/" className="hover:text-[#102A83]">Главная</Link>
        <span>/</span>
        <Link to="/catalog" className="hover:text-[#102A83]">Каталог</Link>
        {category && (
          <>
            <span>/</span>
            <Link to={`/catalog/${category.slug}`} className="hover:text-[#102A83]">
              {category.shortName}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="font-mono text-[#0F172A]">{product.partNumber}</span>
      </nav>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#DDE2EC] rounded-md p-6">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Link
                to={`/catalog?vendor=${encodeURIComponent(product.vendorName)}`}
                className="text-xs font-semibold px-2.5 py-1 rounded bg-[#EEF2FB] text-[#102A83] hover:bg-[#dfe6f7]"
              >
                {product.vendorName}
              </Link>
              {subName && (
                <Link
                  to={`/catalog/${product.categorySlug}?sub=${product.subcategorySlug}`}
                  className="text-xs px-2.5 py-1 rounded bg-[#F6F7FA] border border-[#DDE2EC] text-[#475569] hover:text-[#102A83]"
                >
                  {subName}
                </Link>
              )}
              <button
                type="button"
                onClick={handleCopyPart}
                className="ml-auto inline-flex items-center gap-1.5 text-xs text-[#475569] hover:text-[#102A83] cursor-pointer"
                title="Скопировать артикул"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Скопировано' : 'Копировать артикул'}
              </button>
            </div>

            <div className="font-mono text-xl sm:text-2xl font-semibold text-[#102A83] break-words">
              {product.partNumber}
            </div>
            <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-[#0F172A] leading-snug">
              {product.title}
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#334155] leading-relaxed">
              {product.summary}
            </p>

            {product.datasheetUrl && (
              <div className="mt-5 pt-4 border-t border-[#EEF1F6]">
                <a
                  href={product.datasheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 h-9 px-3.5 rounded border border-[#102A83] text-xs font-semibold text-[#102A83] hover:bg-[#EEF2FB] transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  Скачать техническое описание (PDF)
                </a>
              </div>
            )}
          </div>

          {/* Technical Specs Table */}
          <section className="bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
            <div className="px-5 py-3 bg-[#F1F4F9] border-b border-[#DDE2EC]">
              <h2 className="text-sm font-semibold text-[#0F172A]">Технические характеристики</h2>
            </div>
            <dl className="divide-y divide-[#EEF1F6]">
              <div className="px-5 py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-sm">
                <dt className="sm:col-span-5 text-[#475569]">Артикул (Part Number)</dt>
                <dd className="sm:col-span-7 font-mono font-medium text-[#0F172A]">
                  {product.partNumber}
                </dd>
              </div>
              <div className="px-5 py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-sm">
                <dt className="sm:col-span-5 text-[#475569]">Производитель</dt>
                <dd className="sm:col-span-7 font-medium text-[#0F172A]">
                  <Link
                    to={`/catalog?vendor=${encodeURIComponent(product.vendorName)}`}
                    className="text-[#102A83] hover:underline"
                  >
                    {product.vendorName}
                  </Link>
                </dd>
              </div>
              {Object.entries(product.specs).map(([key, value]) => (
                <div
                  key={key}
                  className="px-5 py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-sm"
                >
                  <dt className="sm:col-span-5 text-[#475569]">{key}</dt>
                  <dd className="sm:col-span-7 font-mono text-[13px] text-[#0F172A]">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        {/* Sticky RFQ card */}
        <aside className="lg:col-span-4 bg-white border border-[#C4CCDC] rounded-md p-5 space-y-4 lg:sticky lg:top-[132px]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EEF1F6]">
            <span className="text-sm font-medium text-[#475569]">Стоимость</span>
            <span className="text-base font-semibold text-[#0F172A]">По запросу (КП)</span>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#475569]">Статус</span>
              {product.availabilityType === 'in_stock' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  В наличии
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] bg-[#FEF3C7] border border-amber-200 rounded px-2 py-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
                  Под заказ
                </span>
              )}
            </div>
            {typeof product.stockCount === 'number' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Доступный остаток</span>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {formatRuNumber(product.stockCount)} шт.
                </span>
              </div>
            )}
            {product.moq && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Мин. партия (MOQ)</span>
                <span className="font-mono text-[#0F172A] tabular-nums">
                  {formatRuNumber(product.moq)} шт.
                </span>
              </div>
            )}
          </div>

          <div className="pt-2 space-y-2.5">
            <label htmlFor="product-qty" className="block text-xs font-medium text-[#334155]">
              Количество, шт.
            </label>
            <input
              id="product-qty"
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addProduct(product, parsedQty)}
              className="w-full h-11 rounded-md bg-[#102A83] hover:bg-[#0B1E61] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Добавить в запрос КП
            </button>
            <button
              type="button"
              onClick={() => {
                addProduct(product, parsedQty);
                openDrawer();
              }}
              className="w-full h-10 rounded-md bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              Оформить запрос сейчас
            </button>
          </div>

          <div className="pt-3 border-t border-[#EEF1F6] space-y-2 text-xs text-[#475569]">
            <p className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#102A83] shrink-0 mt-0.5" />
              Работаем с юридическими лицами по безналичному расчёту с НДС.
            </p>
            <p className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-[#102A83] shrink-0 mt-0.5" />
              Отгрузка из г. Екатеринбург, доставка транспортными компаниями по РФ.
            </p>
          </div>
        </aside>
      </div>

      {/* Related products */}
      {related.length > 0 && (
        <section>
          <h2 className="text-xl font-bold text-[#0F172A] mb-4">Смежные позиции</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {related.map((item) => (
              <ProductMobileCard
                key={item.slug}
                product={item}
                categoryName={getCategoryBySlug(item.categorySlug)?.shortName}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

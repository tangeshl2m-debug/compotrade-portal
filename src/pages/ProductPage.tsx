import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  Copy,
  FileText,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Scale,
  ShieldCheck,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { getCategoryBySlug, getSubcategoryName } from '../data/categories';
import { useContent } from '../context/ContentContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { useRfq } from '../context/RfqContext';
import { useCompare } from '../context/CompareContext';
import { formatRuNumber } from '../utils/search';
import { resolveAssetUrl } from '../utils/assets';
import { ProductMobileCard } from '../components/ProductRowCard';
import { BrandLogo } from '../components/BrandLogo';

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products: PRODUCTS, company: COMPANY, getProductBySlug } = useContent();
  const product = slug ? getProductBySlug(slug) : undefined;
  const { addProduct, openDrawer, setAllowAnalogs, showToast } = useRfq();
  const { isCompared, toggleCompare } = useCompare();
  const [qty, setQty] = useState<string>(String(product?.moq ?? 1));
  const [copied, setCopied] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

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
              to="/quick-order"
              className="h-10 px-4 rounded-md border border-[#C4CCDC] text-sm font-medium text-[#0F172A] inline-flex items-center"
            >
              Заказ по списку
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const category = getCategoryBySlug(product.categorySlug);
  const subName = getSubcategoryName(product.categorySlug, product.subcategorySlug);
  const imgSrc = resolveAssetUrl(product.imageUrl);
  const compared = isCompared(product.slug);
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

  const handleCompare = () => {
    const res = toggleCompare(product.slug);
    if (res === 'limit') {
      showToast('В сравнении максимум 4 позиции');
    } else if (res === 'added') {
      showToast(`Добавлено в сравнение: ${product.partNumber}`);
    }
  };

  const handleFindAnalog = () => {
    addProduct(product, parsedQty);
    setAllowAnalogs(true);
    openDrawer();
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Print-only official header */}
      <div className="hidden print:flex items-center justify-between border-b border-[#0F172A] pb-3 mb-4">
        <BrandLogo variant="color" className="h-7 w-auto" />
        <div className="text-right text-xs text-[#334155]">
          <p className="font-semibold text-[#0F172A]">{COMPANY.legalName} · ИНН {COMPANY.inn}</p>
          <p>{COMPANY.phones[0].display} · {COMPANY.email} · www.compotrade.ru</p>
        </div>
      </div>

      {/* Breadcrumbs */}
      <nav aria-label="Хлебные крошки" className="text-xs text-[#64748B] flex flex-wrap items-center gap-1.5 print:hidden">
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
            <div className="flex flex-wrap items-center gap-2 mb-4 print:hidden">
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
              <div className="ml-auto flex flex-wrap items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={handleCompare}
                  className={`inline-flex items-center gap-1 cursor-pointer ${
                    compared ? 'text-[#B45309] font-semibold' : 'text-[#475569] hover:text-[#102A83]'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  {compared ? 'В сравнении' : 'Сравнить'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 text-[#475569] hover:text-[#102A83] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Печать / PDF
                </button>
                <button
                  type="button"
                  onClick={handleCopyPart}
                  className="inline-flex items-center gap-1 text-[#475569] hover:text-[#102A83] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Скопировано' : 'Копировать артикул'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {imgSrc && (
                <div className="md:col-span-4">
                  <button
                    type="button"
                    onClick={() => setIsLightboxOpen(true)}
                    className="group relative w-full h-48 md:h-52 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-center p-4 cursor-zoom-in overflow-hidden"
                    aria-label="Увеличить изображение товара"
                  >
                    <img
                      src={imgSrc}
                      alt={`${product.partNumber} — ${product.title}`}
                      className="max-w-full max-h-full object-contain"
                    />
                    <span className="absolute bottom-2 right-2 w-7 h-7 rounded bg-white/90 border border-[#DDE2EC] text-[#475569] flex items-center justify-center opacity-80 group-hover:opacity-100 print:hidden">
                      <ZoomIn className="w-3.5 h-3.5" />
                    </span>
                  </button>
                </div>
              )}

              <div className={imgSrc ? 'md:col-span-8' : 'md:col-span-12'}>
                <div className="font-mono text-xl sm:text-2xl font-semibold text-[#102A83] break-words">
                  {product.partNumber}
                </div>
                <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-[#0F172A] leading-snug">
                  {product.title}
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#334155] leading-relaxed">
                  {product.summary}
                </p>

                {product.datasheetUrl && (
                  <div className="mt-4 pt-3 border-t border-[#EEF1F6] print:hidden">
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
            </div>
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
        <aside className="lg:col-span-4 bg-white border border-[#C4CCDC] rounded-md p-5 space-y-4 lg:sticky lg:top-[132px] print:hidden">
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
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#475569]">Срок поставки</span>
              <span className="font-medium text-[#0F172A]">
                {product.leadTime || (product.availabilityType === 'in_stock' ? '1–2 р. дн.' : 'По запросу (КП)')}
              </span>
            </div>
            {product.moq && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Мин. партия (MOQ)</span>
                <span className="font-mono text-[#0F172A] tabular-nums">
                  {formatRuNumber(product.moq)} шт.
                </span>
              </div>
            )}
            {product.packMultiple && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#475569]">Кратность упаковки</span>
                <span className="font-mono text-[#0F172A] tabular-nums">
                  {formatRuNumber(product.packMultiple)} шт.
                </span>
              </div>
            )}
            {product.honestSign && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[#475569]">Маркировка</span>
                <Link
                  to="/delivery#honest-sign"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] bg-teal-50 border border-teal-200 rounded px-2 py-0.5 hover:bg-teal-100"
                >
                  <QrCode className="w-3 h-3" />
                  Честный знак
                </Link>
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
            <button
              type="button"
              onClick={handleFindAnalog}
              className="w-full h-9 rounded-md border border-[#C4CCDC] hover:border-[#102A83] text-[#102A83] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Подобрать аналог / замену
            </button>
          </div>

          <div className="pt-3 border-t border-[#EEF1F6] space-y-2 text-xs text-[#475569]">
            <p className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#102A83] shrink-0 mt-0.5" />
              Работаем с юридическими лицами по безналичному расчёту с НДС.
            </p>
            <p className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-[#102A83] shrink-0 mt-0.5" />
              <span>
                Отгрузка из Екатеринбурга по РФ.{' '}
                <Link to="/delivery" className="text-[#102A83] hover:underline">
                  Условия доставки
                </Link>
              </span>
            </p>
          </div>
        </aside>
      </div>

      {/* Related products */}
      {related.length > 0 && (
        <section className="print:hidden">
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

      {/* Lightbox modal */}
      {isLightboxOpen && imgSrc && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/80 flex items-center justify-center p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Увеличенное фото товара"
          onClick={() => setIsLightboxOpen(false)}
        >
          <div
            className="relative bg-white rounded-md p-4 max-w-3xl w-full max-h-[85vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Закрыть просмотр"
              className="absolute top-3 right-3 w-8 h-8 rounded border border-[#DDE2EC] bg-white text-[#475569] hover:text-[#0F172A] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={imgSrc}
              alt={`${product.partNumber} — ${product.title}`}
              className="max-h-[70vh] w-auto object-contain"
            />
            <p className="mt-3 text-xs text-[#475569] font-mono">
              {product.partNumber} — {product.vendorName}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

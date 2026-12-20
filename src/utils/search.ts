import type { Category, Product, Vendor } from '../types/catalog';
import { CATEGORIES } from '../data/categories';
import { PRODUCTS } from '../data/products';
import { VENDORS } from '../data/vendors';

export function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\s\-_/.,()]+/g, '')
    .trim();
}

export function matchesProductQuery(product: Product, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const normQ = normalizeQuery(rawQuery);
  const category = CATEGORIES.find((c) => c.slug === product.categorySlug);
  const haystack = [
    product.partNumber,
    product.title,
    product.vendorName,
    product.summary,
    category?.name ?? '',
    category?.shortName ?? '',
    ...Object.keys(product.specs),
    ...Object.values(product.specs),
  ]
    .join(' ')
    .toLowerCase();

  if (haystack.includes(q)) return true;
  if (normQ.length >= 2 && normalizeQuery(product.partNumber).includes(normQ)) return true;
  if (normQ.length >= 2 && normalizeQuery(product.vendorName).includes(normQ)) return true;
  return false;
}

export interface SearchSuggestions {
  products: Product[];
  vendors: Vendor[];
  categories: Category[];
}

export function getSearchSuggestions(
  rawQuery: string,
  sourceProducts: Product[] = PRODUCTS,
  sourceVendors: Vendor[] = VENDORS
): SearchSuggestions {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return { products: [], vendors: [], categories: [] };
  }
  const normQ = normalizeQuery(rawQuery);

  const products = sourceProducts.filter((p) => matchesProductQuery(p, rawQuery))
    .sort((a, b) => {
      const aExact = normalizeQuery(a.partNumber).startsWith(normQ) ? 0 : 1;
      const bExact = normalizeQuery(b.partNumber).startsWith(normQ) ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      if (a.availabilityType !== b.availabilityType) {
        return a.availabilityType === 'in_stock' ? -1 : 1;
      }
      return a.partNumber.localeCompare(b.partNumber);
    })
    .slice(0, 6);

  const vendors = sourceVendors.filter(
    (v) =>
      v.name.toLowerCase().includes(q) ||
      (normQ.length >= 2 && normalizeQuery(v.name).includes(normQ))
  ).slice(0, 5);

  const categories = CATEGORIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.shortName.toLowerCase().includes(q) ||
      c.subcategories.some((s) => s.name.toLowerCase().includes(q))
  ).slice(0, 3);

  return { products, vendors, categories };
}

export function formatRuNumber(num: number): string {
  return new Intl.NumberFormat('ru-RU').format(num);
}

export function pluralize(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

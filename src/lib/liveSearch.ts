export type LiveCurrency = 'RUB' | 'USD' | 'EUR';

export interface LivePriceBreak {
  qty: number;
  price: number;
}

export interface LiveOffer {
  id: string;
  partNumber: string;
  manufacturer: string;
  description: string;
  warehouseLabel: string;
  region: 'EU' | 'US' | 'ASIA' | 'GLOBAL';
  tier: 'franchised' | 'warehouse' | 'broker';
  stock: number;
  moq: number;
  packMultiple: number;
  leadTimeDays: number;
  leadTimeLabel: string;
  currency: LiveCurrency;
  unitPrice: number | null;
  priceBreaks: LivePriceBreak[];
  datasheetUrl?: string;
  sourceProvider?: string;
}

export interface LiveSearchResponse {
  ok: boolean;
  enabled?: boolean;
  query: string;
  currency: LiveCurrency;
  rates?: Record<string, number>;
  configuredProviders: string[];
  searchedProviders: string[];
  errors: Array<{ provider: string; message: string }>;
  offers: LiveOffer[];
  cached?: boolean;
  elapsedMs?: number;
  error?: string;
}

export const LIVE_SEARCH_API_URL =
  import.meta.env.VITE_LIVE_SEARCH_URL || 'https://compotrade-search.tangesh1.workers.dev';

export async function searchGlobalWarehouses(
  query: string,
  currency: LiveCurrency = 'RUB',
  nocache = false,
  signal?: AbortSignal
): Promise<LiveSearchResponse> {
  const params = new URLSearchParams({
    q: query.trim(),
    currency,
  });
  if (nocache) params.set('nocache', '1');

  const res = await fetch(`${LIVE_SEARCH_API_URL}/search?${params.toString()}`, {
    method: 'GET',
    signal,
  });
  const data = (await res.json()) as LiveSearchResponse;
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export function formatCurrencyPrice(amount: number | null, currency: LiveCurrency): string {
  if (amount === null || !Number.isFinite(amount)) return 'По запросу';
  const formatted = amount.toLocaleString('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (currency === 'USD') return `$ ${formatted}`;
  if (currency === 'EUR') return `€ ${formatted}`;
  return `${formatted} ₽`;
}

import { useEffect, useState } from 'react';

export interface CbrRates {
  usd: number;
  eur: number;
  dateLabel: string;
}

const CACHE_KEY = 'compotrade_cbr_rates_v1';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

interface CachedRates {
  ts: number;
  data: CbrRates;
}

function readCachedRates(): CbrRates | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRates;
    if (
      parsed &&
      typeof parsed.ts === 'number' &&
      Date.now() - parsed.ts < CACHE_TTL_MS &&
      parsed.data &&
      typeof parsed.data.usd === 'number' &&
      typeof parsed.data.eur === 'number'
    ) {
      return parsed.data;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function useCbrRates(): CbrRates | null {
  const [rates, setRates] = useState<CbrRates | null>(() => readCachedRates());

  useEffect(() => {
    if (rates) return;
    let cancelled = false;

    fetch('https://www.cbr-xml-daily.ru/daily_json.js')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: {
        Date?: string;
        Valute?: { USD?: { Value?: number }; EUR?: { Value?: number } };
      } | null) => {
        if (cancelled || !json?.Valute?.USD?.Value || !json?.Valute?.EUR?.Value) return;
        const dateObj = json.Date ? new Date(json.Date) : new Date();
        const dateLabel = Number.isNaN(dateObj.getTime())
          ? ''
          : dateObj.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
        const next: CbrRates = {
          usd: json.Valute.USD.Value,
          eur: json.Valute.EUR.Value,
          dateLabel,
        };
        setRates(next);
        try {
          window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: next }));
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // fail silently if offline or blocked
      });

    return () => {
      cancelled = true;
    };
  }, [rates]);

  return rates;
}

export function formatRateRu(val: number): string {
  return val.toFixed(2).replace('.', ',');
}

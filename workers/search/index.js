const SUPABASE_URL = 'https://onrdwefptqcuwyhszqva.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_uQveTGks8IMtiw6s5lcvDg_Zqmeidhw';

const ALLOWED_ORIGINS = new Set([
  'https://compotrade-portal.tangesh1.workers.dev',
  'https://compotrade.ru',
  'https://www.compotrade.ru',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);

// Lightweight in-isolate caches
let configCache = { ts: 0, data: null };
let ratesCache = { ts: 0, data: null };
const oauthCache = new Map();

function corsHeaders(origin) {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : 'https://compotrade-portal.tangesh1.workers.dev';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function loadSearchConfig(env, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && configCache.data && now - configCache.ts < 30_000) {
    return configCache.data;
  }
  const secret = env?.WORKER_SECRET;
  if (!secret) {
    throw new Error('WORKER_SECRET is not configured');
  }
  const res = await fetchWithTimeout(
    `${SUPABASE_URL}/rest/v1/rpc/get_worker_search_config`,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_secret: secret }),
    },
    5000
  );
  if (!res.ok) {
    throw new Error(`Failed to load search config: HTTP ${res.status}`);
  }
  const data = await res.json();
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid search config response');
  }
  configCache = { ts: now, data };
  return data;
}

async function loadCbrRates() {
  const now = Date.now();
  if (ratesCache.data && now - ratesCache.ts < 3_600_000) {
    return ratesCache.data;
  }
  try {
    const res = await fetchWithTimeout('https://www.cbr-xml-daily.ru/daily_json.js', {}, 4000);
    if (res.ok) {
      const json = await res.json();
      const v = json?.Valute ?? {};
      const rates = {
        RUB: 1,
        USD: Number(v.USD?.Value) || 95,
        EUR: Number(v.EUR?.Value) || 103,
        GBP: Number(v.GBP?.Value) || 120,
        CNY: Number(v.CNY?.Value) || 13,
      };
      ratesCache = { ts: now, data: rates };
      return rates;
    }
  } catch {
    // fallback below
  }
  return ratesCache.data ?? { RUB: 1, USD: 95, EUR: 103, GBP: 120, CNY: 13 };
}

function convertAndMarkup(amount, fromCurrency, targetCurrency, rates, markupPercent) {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const from = String(fromCurrency || 'USD').toUpperCase();
  const to = String(targetCurrency || 'RUB').toUpperCase();
  const fromRate = rates[from] ?? rates.USD;
  const toRate = rates[to] ?? 1;
  const inRub = amount * fromRate;
  const converted = inRub / toRate;
  const withMarkup = converted * (1 + Math.max(0, Number(markupPercent) || 0) / 100);
  return Math.round(withMarkup * 100) / 100;
}

function parseNumericPrice(raw) {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string') return NaN;
  const cleaned = raw.replace(/[^\d.,]/g, '').replace(',', '.');
  return parseFloat(cleaned);
}

function formatLeadTime(baseDays, extraDays, inStock) {
  const extra = Math.max(0, Number(extraDays) || 0);
  if (inStock) {
    const minD = Math.max(3, 5 + extra);
    const maxD = minD + 5;
    return { days: minD, label: `${minD}–${maxD} дн.` };
  }
  const base = Number.isFinite(baseDays) && baseDays > 0 ? baseDays : 21;
  const total = base + extra;
  if (total <= 14) return { days: total, label: `~${total} дн.` };
  const weeks = Math.max(2, Math.ceil(total / 7));
  return { days: total, label: `${weeks}–${weeks + 1} нед.` };
}

function mapCountryToRegion(countryRaw) {
  const c = String(countryRaw || '').toUpperCase();
  if (['US', 'USA', 'CA', 'CANADA'].includes(c)) return { region: 'US', label: 'Склад США' };
  if (['CN', 'HK', 'TW', 'SG', 'JP', 'KR', 'ASIA'].includes(c)) return { region: 'ASIA', label: 'Склад Азия' };
  if (['DE', 'GB', 'UK', 'PL', 'NL', 'FR', 'IT', 'EU', 'AT', 'CH', 'SE', 'CZ'].includes(c)) {
    return { region: 'EU', label: 'Склад Европа' };
  }
  return { region: 'GLOBAL', label: 'Мировой склад' };
}

/* ==================== 1. MOUSER (FREE API KEY) ==================== */
async function searchMouser(query, cfg) {
  const apiKey = cfg?.apiKey?.trim();
  if (!cfg?.enabled || !apiKey) return [];

  const res = await fetchWithTimeout(
    `https://api.mouser.com/api/v1/search/partnumber?apiKey=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        SearchByPartRequest: {
          mouserPartNumber: query,
          partSearchOptions: 'None',
        },
      }),
    },
    7000
  );
  if (!res.ok) throw new Error(`Mouser HTTP ${res.status}`);
  const data = await res.json();
  const parts = data?.SearchResults?.Parts ?? [];

  return parts.slice(0, 12).map((p, idx) => {
    const stock = parseInt(String(p.AvailabilityInStock || '0').replace(/\D/g, ''), 10) || 0;
    const moq = parseInt(String(p.Min || '1'), 10) || 1;
    const mult = parseInt(String(p.Mult || '1'), 10) || 1;
    const leadRaw = String(p.LeadTime || '');
    const leadDaysMatch = leadRaw.match(/(\d+)/);
    const baseDays = leadDaysMatch ? parseInt(leadDaysMatch[1], 10) : 21;
    const breaks = (p.PriceBreaks ?? [])
      .map((b) => ({
        qty: parseInt(String(b.Quantity || '1'), 10) || 1,
        price: parseNumericPrice(b.Price),
        currency: b.Currency || 'USD',
      }))
      .filter((b) => Number.isFinite(b.price) && b.price > 0);

    return {
      id: `mouser-${p.MouserPartNumber || idx}`,
      partNumber: p.ManufacturerPartNumber || query,
      manufacturer: p.Manufacturer || 'Не указан',
      description: p.Description || '',
      warehouseLabel: 'Официальный дистрибьютор (США)',
      region: 'US',
      tier: 'franchised',
      stock,
      moq,
      packMultiple: mult,
      baseLeadDays: baseDays,
      rawBreaks: breaks,
      datasheetUrl: p.DataSheetUrl || undefined,
      sourceProvider: 'Mouser',
    };
  });
}

/* ==================== 2. DIGIKEY v4 (FREE TIER) ==================== */
async function getDigiKeyToken(clientId, clientSecret) {
  const key = `digikey:${clientId}`;
  const cached = oauthCache.get(key);
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  });
  const res = await fetchWithTimeout(
    'https://api.digikey.com/v1/oauth2/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
    6000
  );
  if (!res.ok) throw new Error(`DigiKey OAuth HTTP ${res.status}`);
  const data = await res.json();
  if (!data?.access_token) throw new Error('DigiKey OAuth: no access_token');
  oauthCache.set(key, {
    token: data.access_token,
    exp: Date.now() + (Number(data.expires_in) || 540) * 1000,
  });
  return data.access_token;
}

async function searchDigiKey(query, cfg) {
  const clientId = cfg?.clientId?.trim();
  const clientSecret = cfg?.clientSecret?.trim();
  if (!cfg?.enabled || !clientId || !clientSecret) return [];

  const token = await getDigiKeyToken(clientId, clientSecret);
  const res = await fetchWithTimeout(
    'https://api.digikey.com/products/v4/search/keyword',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-DIGIKEY-Client-Id': clientId,
        'X-DIGIKEY-Locale-Site': 'US',
        'X-DIGIKEY-Locale-Language': 'en',
        'X-DIGIKEY-Locale-Currency': 'USD',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ Keywords: query, Limit: 12 }),
    },
    7000
  );
  if (!res.ok) throw new Error(`DigiKey HTTP ${res.status}`);
  const data = await res.json();
  const products = data?.Products ?? [];

  return products.slice(0, 12).map((p, idx) => {
    const variation = p.ProductVariations?.[0] ?? {};
    const stock = Number(p.QuantityAvailable) || 0;
    const moq = Number(variation.MinimumOrderQuantity) || 1;
    const leadWeeks = parseInt(String(p.ManufacturerLeadWeeks || '0'), 10);
    const breaks = (variation.StandardPricing ?? [])
      .map((b) => ({
        qty: Number(b.BreakQuantity) || 1,
        price: Number(b.UnitPrice),
        currency: 'USD',
      }))
      .filter((b) => Number.isFinite(b.price) && b.price > 0);

    return {
      id: `digikey-${variation.DigiKeyProductNumber || idx}`,
      partNumber: p.ManufacturerProductNumber || query,
      manufacturer: p.Manufacturer?.Name || 'Не указан',
      description: p.Description?.ProductDescription || p.Description?.DetailedDescription || '',
      warehouseLabel: 'Официальный дистрибьютор (США / Европа)',
      region: 'US',
      tier: 'franchised',
      stock,
      moq,
      packMultiple: 1,
      baseLeadDays: leadWeeks > 0 ? leadWeeks * 7 : 21,
      rawBreaks: breaks,
      datasheetUrl: p.DatasheetUrl || undefined,
      sourceProvider: 'DigiKey',
    };
  });
}

/* ==================== 3. NEXAR / OCTOPART (150+ WAREHOUSES) ==================== */
async function getNexarToken(clientId, clientSecret) {
  const key = `nexar:${clientId}`;
  const cached = oauthCache.get(key);
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });
  const res = await fetchWithTimeout(
    'https://identity.nexar.com/connect/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
    6000
  );
  if (!res.ok) throw new Error(`Nexar OAuth HTTP ${res.status}`);
  const data = await res.json();
  if (!data?.access_token) throw new Error('Nexar OAuth: no access_token');
  oauthCache.set(key, {
    token: data.access_token,
    exp: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  });
  return data.access_token;
}

async function searchNexar(query, cfg) {
  const clientId = cfg?.clientId?.trim();
  const clientSecret = cfg?.clientSecret?.trim();
  if (!cfg?.enabled || !clientId || !clientSecret) return [];

  const token = await getNexarToken(clientId, clientSecret);
  const gql = `
    query SearchMpn($q: String!) {
      supSearchMpn(q: $q, limit: 8) {
        results {
          part {
            mpn
            shortDescription
            manufacturer { name }
            bestDatasheet { url }
            sellers(includeBrokers: true) {
              company { name }
              isAuthorized
              country
              offers {
                inventoryLevel
                moq
                factoryLeadDays
                prices { quantity price currency }
              }
            }
          }
        }
      }
    }
  `;
  const res = await fetchWithTimeout(
    'https://api.nexar.com/graphql',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: gql, variables: { q: query } }),
    },
    7500
  );
  if (!res.ok) throw new Error(`Nexar GraphQL HTTP ${res.status}`);
  const json = await res.json();
  if (json?.errors?.length) {
    throw new Error(json.errors[0].message || 'Nexar GraphQL error');
  }
  const results = json?.data?.supSearchMpn?.results ?? [];
  const offers = [];

  for (const r of results) {
    const part = r?.part;
    if (!part) continue;
    for (const seller of part.sellers ?? []) {
      const reg = mapCountryToRegion(seller.country);
      const tier = seller.isAuthorized ? 'franchised' : 'warehouse';
      const label = seller.isAuthorized
        ? `Официальный дистрибьютор (${reg.label.replace('Склад ', '')})`
        : reg.label;
      for (const offer of seller.offers ?? []) {
        const breaks = (offer.prices ?? [])
          .map((pr) => ({
            qty: Number(pr.quantity) || 1,
            price: Number(pr.price),
            currency: pr.currency || 'USD',
          }))
          .filter((b) => Number.isFinite(b.price) && b.price > 0);
        offers.push({
          id: `nexar-${part.mpn}-${seller.company?.name || 's'}-${offers.length}`,
          partNumber: part.mpn || query,
          manufacturer: part.manufacturer?.name || 'Не указан',
          description: part.shortDescription || '',
          warehouseLabel: label,
          region: reg.region,
          tier,
          stock: Number(offer.inventoryLevel) || 0,
          moq: Number(offer.moq) || 1,
          packMultiple: 1,
          baseLeadDays: Number(offer.factoryLeadDays) || 21,
          rawBreaks: breaks,
          datasheetUrl: part.bestDatasheet?.url || undefined,
          sourceProvider: `Nexar / ${seller.company?.name || 'Supplier'}`,
        });
      }
    }
  }
  return offers.slice(0, 40);
}

/* ==================== 4. OEMSECRETS (140+ DISTRIBUTORS) ==================== */
async function searchOemSecrets(query, cfg) {
  const apiKey = cfg?.apiKey?.trim();
  if (!cfg?.enabled || !apiKey) return [];

  const url = `https://oemsecretsapi.com/partsearch?apiKey=${encodeURIComponent(apiKey)}&searchTerm=${encodeURIComponent(query)}&currency=USD`;
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 7500);
  if (!res.ok) throw new Error(`OEMSecrets HTTP ${res.status}`);
  const data = await res.json();
  const rows = Array.isArray(data?.stock) ? data.stock : [];

  return rows.slice(0, 40).map((row, idx) => {
    const reg = mapCountryToRegion(row.distributor?.distributor_country);
    const usdPrices = row.prices?.USD ?? [];
    const breaks = Array.isArray(usdPrices)
      ? usdPrices
          .map((b) => ({
            qty: Number(b.unit_break) || 1,
            price: parseNumericPrice(b.unit_price),
            currency: 'USD',
          }))
          .filter((b) => Number.isFinite(b.price) && b.price > 0)
      : [];

    return {
      id: `oem-${row.part_number || idx}-${idx}`,
      partNumber: row.part_number || query,
      manufacturer: row.manufacturer || 'Не указан',
      description: row.description || '',
      warehouseLabel: `Официальный дистрибьютор (${reg.label.replace('Склад ', '')})`,
      region: reg.region,
      tier: 'franchised',
      stock: parseInt(String(row.quantity_in_stock || '0'), 10) || 0,
      moq: parseInt(String(row.moq || '1'), 10) || 1,
      packMultiple: 1,
      baseLeadDays: (parseInt(String(row.lead_time_weeks || '0'), 10) || 3) * 7,
      rawBreaks: breaks,
      datasheetUrl: row.datasheet_url || undefined,
      sourceProvider: `OEMSecrets / ${row.distributor?.distributor_name || 'Distributor'}`,
    };
  });
}

/* ==================== 5. TME (FREE EU WAREHOUSE API) ==================== */
function rfc3986Encode(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

async function tmeSignedPost(endpoint, params, token, appSecret) {
  const allParams = { ...params, Token: token };
  const sortedKeys = Object.keys(allParams).sort();
  const encodedPairs = [];
  for (const k of sortedKeys) {
    const val = allParams[k];
    if (Array.isArray(val)) {
      val.forEach((v, i) => {
        encodedPairs.push(`${rfc3986Encode(`${k}[${i}]`)}=${rfc3986Encode(String(v))}`);
      });
    } else {
      encodedPairs.push(`${rfc3986Encode(k)}=${rfc3986Encode(String(val))}`);
    }
  }
  const paramString = encodedPairs.join('&');
  const signatureBase = `POST&${rfc3986Encode(endpoint)}&${rfc3986Encode(paramString)}`;

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(appSecret),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(signatureBase));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));

  const body = `${paramString}&ApiSignature=${rfc3986Encode(sigB64)}`;
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
    7000
  );
  if (!res.ok) throw new Error(`TME HTTP ${res.status}`);
  return res.json();
}

async function searchTme(query, cfg) {
  const token = cfg?.token?.trim();
  const appSecret = cfg?.appSecret?.trim();
  if (!cfg?.enabled || !token || !appSecret) return [];

  const searchRes = await tmeSignedPost(
    'https://api.tme.eu/Products/Search.json',
    { Country: 'PL', Language: 'EN', SearchPlain: query },
    token,
    appSecret
  );
  const items = (searchRes?.Data?.ProductList ?? []).slice(0, 10);
  if (items.length === 0) return [];

  const symbols = items.map((p) => p.Symbol);
  const priceRes = await tmeSignedPost(
    'https://api.tme.eu/Products/GetPricesAndStocks.json',
    { Country: 'PL', Language: 'EN', Currency: 'EUR', SymbolList: symbols },
    token,
    appSecret
  );
  const priceMap = new Map();
  for (const row of priceRes?.Data?.ProductList ?? []) {
    priceMap.set(row.Symbol, row);
  }

  return items.map((p, idx) => {
    const ps = priceMap.get(p.Symbol) ?? {};
    const breaks = (ps.PriceList ?? [])
      .map((b) => ({
        qty: Number(b.Amount) || 1,
        price: Number(b.PriceValue),
        currency: priceRes?.Data?.Currency || 'EUR',
      }))
      .filter((b) => Number.isFinite(b.price) && b.price > 0);

    return {
      id: `tme-${p.Symbol || idx}`,
      partNumber: p.OriginalSymbol || p.Symbol || query,
      manufacturer: p.Producer || 'Не указан',
      description: p.Description || '',
      warehouseLabel: 'Официальный дистрибьютор (Европа)',
      region: 'EU',
      tier: 'franchised',
      stock: Number(ps.Amount) || 0,
      moq: Number(p.MinAmount) || 1,
      packMultiple: Number(p.Multiples) || 1,
      baseLeadDays: 10,
      rawBreaks: breaks,
      datasheetUrl: p.ProductInformationPage || undefined,
      sourceProvider: 'TME',
    };
  });
}

/* ==================== 6. FARNELL / ELEMENT14 (FREE API KEY) ==================== */
async function searchElement14(query, cfg) {
  const apiKey = cfg?.apiKey?.trim();
  if (!cfg?.enabled || !apiKey) return [];

  const params = new URLSearchParams({
    term: `any:${query}`,
    'storeInfo.id': 'uk.farnell.com',
    'resultsSettings.offset': '0',
    'resultsSettings.numberOfResults': '12',
    'resultsSettings.responseGroup': 'large',
    'callInfo.omitXmlSchema': 'false',
    'callInfo.responseDataFormat': 'JSON',
    'callInfo.apiKey': apiKey,
  });
  const res = await fetchWithTimeout(
    `https://api.element14.com/catalog/products?${params.toString()}`,
    { headers: { Accept: 'application/json' } },
    7000
  );
  if (!res.ok) throw new Error(`Element14 HTTP ${res.status}`);
  const data = await res.json();
  const products = data?.keywordSearchReturn?.products ?? [];

  return products.slice(0, 12).map((p, idx) => {
    const breaks = (p.prices ?? [])
      .map((b) => ({
        qty: Number(b.from) || 1,
        price: Number(b.cost),
        currency: 'GBP',
      }))
      .filter((b) => Number.isFinite(b.price) && b.price > 0);

    return {
      id: `e14-${p.sku || idx}`,
      partNumber: p.translatedManufacturerPartNumber || p.sku || query,
      manufacturer: p.vendorName || 'Не указан',
      description: p.displayName || '',
      warehouseLabel: 'Официальный дистрибьютор (Европа)',
      region: 'EU',
      tier: 'franchised',
      stock: Number(p.stock?.level) || 0,
      moq: Number(p.translatedMinimumOrderQuality) || 1,
      packMultiple: Number(p.packSize) || 1,
      baseLeadDays: 14,
      rawBreaks: breaks,
      datasheetUrl: p.datasheets?.[0]?.url || undefined,
      sourceProvider: 'Element14',
    };
  });
}

function getConfiguredProviders(providers) {
  const p = providers ?? {};
  const list = [];
  if (p.nexar?.enabled && p.nexar?.clientId && p.nexar?.clientSecret) list.push('nexar');
  if (p.oemsecrets?.enabled && p.oemsecrets?.apiKey) list.push('oemsecrets');
  if (p.mouser?.enabled && p.mouser?.apiKey) list.push('mouser');
  if (p.digikey?.enabled && p.digikey?.clientId && p.digikey?.clientSecret) list.push('digikey');
  if (p.tme?.enabled && p.tme?.token && p.tme?.appSecret) list.push('tme');
  if (p.element14?.enabled && p.element14?.apiKey) list.push('element14');
  return list;
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      try {
        const cfg = await loadSearchConfig(env, true);
        const configured = getConfiguredProviders(cfg.providers);
        return Response.json(
          {
            ok: true,
            enabled: Boolean(cfg.enabled),
            configuredProviders: configured,
            configuredCount: configured.length,
            timestamp: new Date().toISOString(),
          },
          { status: 200, headers: { ...headers, 'Cache-Control': 'no-store' } }
        );
      } catch (err) {
        return Response.json(
          { ok: false, error: err instanceof Error ? err.message : 'Health error' },
          { status: 500, headers }
        );
      }
    }

    if (request.method === 'GET' && url.pathname === '/search') {
      const startedAt = Date.now();
      const rawQuery = (url.searchParams.get('q') || '').trim();
      const currency = ['RUB', 'USD', 'EUR'].includes((url.searchParams.get('currency') || 'RUB').toUpperCase())
        ? (url.searchParams.get('currency') || 'RUB').toUpperCase()
        : 'RUB';
      const nocache = url.searchParams.get('nocache') === '1';

      if (rawQuery.length < 2 || rawQuery.length > 64) {
        return Response.json(
          { ok: false, error: 'Запрос должен содержать от 2 до 64 символов.' },
          { status: 400, headers }
        );
      }

      // Check Cloudflare edge cache (10 min) unless nocache=1
      const cacheKey = new Request(
        `https://cache.compotrade.internal/search?q=${encodeURIComponent(rawQuery.toLowerCase())}&c=${currency}`
      );
      const cache = caches.default;
      if (!nocache) {
        const hit = await cache.match(cacheKey);
        if (hit) {
          const hitBody = await hit.text();
          return new Response(hitBody, {
            status: 200,
            headers: {
              ...headers,
              'Content-Type': 'application/json; charset=utf-8',
              'X-Cache': 'HIT',
            },
          });
        }
      }

      try {
        const [cfg, rates] = await Promise.all([loadSearchConfig(env, nocache), loadCbrRates()]);
        const configuredProviders = getConfiguredProviders(cfg.providers);

        if (!cfg.enabled || configuredProviders.length === 0) {
          return Response.json(
            {
              ok: true,
              enabled: Boolean(cfg.enabled),
              query: rawQuery,
              currency,
              rates,
              configuredProviders,
              searchedProviders: [],
              errors: [],
              offers: [],
              cached: false,
              elapsedMs: Date.now() - startedAt,
            },
            { status: 200, headers: { ...headers, 'Cache-Control': 'no-store' } }
          );
        }

        const p = cfg.providers ?? {};
        const jobs = [
          { name: 'nexar', fn: () => searchNexar(rawQuery, p.nexar) },
          { name: 'oemsecrets', fn: () => searchOemSecrets(rawQuery, p.oemsecrets) },
          { name: 'mouser', fn: () => searchMouser(rawQuery, p.mouser) },
          { name: 'digikey', fn: () => searchDigiKey(rawQuery, p.digikey) },
          { name: 'tme', fn: () => searchTme(rawQuery, p.tme) },
          { name: 'element14', fn: () => searchElement14(rawQuery, p.element14) },
        ].filter((j) => configuredProviders.includes(j.name));

        const settled = await Promise.allSettled(jobs.map((j) => j.fn()));
        const rawOffers = [];
        const errors = [];

        settled.forEach((res, idx) => {
          const providerName = jobs[idx].name;
          if (res.status === 'fulfilled') {
            rawOffers.push(...res.value);
          } else {
            errors.push({
              provider: providerName,
              message: res.reason instanceof Error ? res.reason.message : String(res.reason),
            });
          }
        });

        const markupPercent = Number(cfg.markup_percent) || 0;
        const extraLeadDays = Number(cfg.extra_lead_days) || 0;
        const showPrices = cfg.show_prices !== false;
        const hideNames = cfg.hide_supplier_names !== false;

        const offers = rawOffers
          .map((o) => {
            const lead = formatLeadTime(o.baseLeadDays, extraLeadDays, o.stock > 0);
            const priceBreaks = showPrices
              ? (o.rawBreaks ?? [])
                  .map((b) => ({
                    qty: b.qty,
                    price: convertAndMarkup(b.price, b.currency, currency, rates, markupPercent),
                  }))
                  .filter((b) => b.price !== null)
                  .sort((a, b) => a.qty - b.qty)
              : [];

            return {
              id: o.id,
              partNumber: o.partNumber,
              manufacturer: o.manufacturer,
              description: o.description,
              warehouseLabel: o.warehouseLabel,
              region: o.region,
              tier: o.tier,
              stock: o.stock,
              moq: o.moq,
              packMultiple: o.packMultiple,
              leadTimeDays: lead.days,
              leadTimeLabel: lead.label,
              currency,
              unitPrice: priceBreaks[0]?.price ?? null,
              priceBreaks,
              datasheetUrl: o.datasheetUrl,
              ...(hideNames ? {} : { sourceProvider: o.sourceProvider }),
            };
          })
          .sort((a, b) => {
            if ((a.stock > 0) !== (b.stock > 0)) return a.stock > 0 ? -1 : 1;
            if (a.leadTimeDays !== b.leadTimeDays) return a.leadTimeDays - b.leadTimeDays;
            if (a.unitPrice !== null && b.unitPrice !== null) return a.unitPrice - b.unitPrice;
            return b.stock - a.stock;
          });

        const payload = {
          ok: true,
          enabled: true,
          query: rawQuery,
          currency,
          rates,
          configuredProviders,
          searchedProviders: jobs.map((j) => j.name),
          errors,
          offers,
          cached: false,
          elapsedMs: Date.now() - startedAt,
        };

        console.log(
          JSON.stringify({
            event: 'live_search',
            query: rawQuery,
            currency,
            providers: configuredProviders,
            offerCount: offers.length,
            errorCount: errors.length,
            elapsedMs: payload.elapsedMs,
          })
        );

        const bodyText = JSON.stringify(payload);
        if (offers.length > 0 && !nocache) {
          const toCache = new Response(JSON.stringify({ ...payload, cached: true }), {
            status: 200,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'public, max-age=600',
            },
          });
          ctx.waitUntil(cache.put(cacheKey, toCache));
        }

        return new Response(bodyText, {
          status: 200,
          headers: {
            ...headers,
            'Content-Type': 'application/json; charset=utf-8',
            'X-Cache': 'MISS',
          },
        });
      } catch (err) {
        return Response.json(
          { ok: false, error: err instanceof Error ? err.message : 'Search error' },
          { status: 500, headers }
        );
      }
    }

    return new Response('Not Found', { status: 404, headers });
  },
};

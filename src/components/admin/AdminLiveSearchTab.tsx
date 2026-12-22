import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  KeyRound,
  RefreshCw,
  Save,
  Search,
  Sliders,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  formatCurrencyPrice,
  searchGlobalWarehouses,
  type LiveCurrency,
  type LiveSearchResponse,
} from '../../lib/liveSearch';

interface AdminLiveSearchTabProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

interface ProviderConfig {
  enabled?: boolean;
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
  token?: string;
  appSecret?: string;
}

interface SearchConfigState {
  enabled: boolean;
  markup_percent: number;
  extra_lead_days: number;
  hide_supplier_names: boolean;
  show_prices: boolean;
  providers: {
    nexar: ProviderConfig;
    oemsecrets: ProviderConfig;
    mouser: ProviderConfig;
    digikey: ProviderConfig;
    tme: ProviderConfig;
    element14: ProviderConfig;
  };
}

const DEFAULT_STATE: SearchConfigState = {
  enabled: true,
  markup_percent: 25,
  extra_lead_days: 7,
  hide_supplier_names: true,
  show_prices: true,
  providers: {
    nexar: { enabled: false, clientId: '', clientSecret: '' },
    oemsecrets: { enabled: false, apiKey: '' },
    mouser: { enabled: false, apiKey: '' },
    digikey: { enabled: false, clientId: '', clientSecret: '' },
    tme: { enabled: false, token: '', appSecret: '' },
    element14: { enabled: false, apiKey: '' },
  },
};

type ProviderKey = keyof SearchConfigState['providers'];

interface ProviderMeta {
  key: ProviderKey;
  name: string;
  badge: string;
  coverage: string;
  signupUrl: string;
  fields: Array<{ field: keyof ProviderConfig; label: string; secret?: boolean; placeholder: string }>;
}

const PROVIDER_CARDS: ProviderMeta[] = [
  {
    key: 'nexar',
    name: 'Nexar (Octopart)',
    badge: 'Агрегатор · 150+ складов',
    coverage: 'DigiKey, Mouser, Arrow, Farnell, TME, RS, Future, LCSC и др. Есть бесплатный Evaluation tier.',
    signupUrl: 'https://portal.nexar.com/',
    fields: [
      { field: 'clientId', label: 'Client ID', placeholder: 'Nexar Client ID' },
      { field: 'clientSecret', label: 'Client Secret', secret: true, placeholder: 'Nexar Client Secret' },
    ],
  },
  {
    key: 'oemsecrets',
    name: 'OEMSecrets API',
    badge: 'Агрегатор · 140+ дистрибьюторов',
    coverage: 'Поиск по 140+ официальным дистрибьюторам мира одним ключом. Бесплатный тестовый ключ по заявке.',
    signupUrl: 'https://www.oemsecrets.com/api',
    fields: [{ field: 'apiKey', label: 'API Key', secret: true, placeholder: 'OEMSecrets API Key' }],
  },
  {
    key: 'mouser',
    name: 'Mouser Electronics',
    badge: 'Бесплатный ключ · США',
    coverage: 'Официальный Search API (~1 млн позиций, наличие, MOQ, ценовые ступени и PDF-даташиты).',
    signupUrl: 'https://www.mouser.com/api-hub/',
    fields: [{ field: 'apiKey', label: 'Search API Key', secret: true, placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' }],
  },
  {
    key: 'digikey',
    name: 'DigiKey API v4',
    badge: 'Бесплатно · до 1 000 зап./день',
    coverage: 'Крупнейший мировой каталог (~15 млн позиций). Бесплатный тариф Production Free.',
    signupUrl: 'https://developer.digikey.com/',
    fields: [
      { field: 'clientId', label: 'Client ID', placeholder: 'DigiKey Client ID' },
      { field: 'clientSecret', label: 'Client Secret', secret: true, placeholder: 'DigiKey Client Secret' },
    ],
  },
  {
    key: 'tme',
    name: 'TME (Европа)',
    badge: 'Бесплатный ключ · ЕС',
    coverage: 'Огромный европейский склад (Польша), быстрая доставка в РФ через логистов, цены в EUR.',
    signupUrl: 'https://developers.tme.eu/',
    fields: [
      { field: 'token', label: 'Token', placeholder: 'TME Token' },
      { field: 'appSecret', label: 'Application Secret', secret: true, placeholder: 'TME App Secret' },
    ],
  },
  {
    key: 'element14',
    name: 'Farnell / Element14',
    badge: 'Бесплатный ключ · Европа / США',
    coverage: 'Официальный каталог Farnell UK/EU и Newark US, остатки и цены в реальном времени.',
    signupUrl: 'https://partner.element14.com/',
    fields: [{ field: 'apiKey', label: 'API Key', secret: true, placeholder: 'Element14 API Key' }],
  },
];

export function AdminLiveSearchTab({ onNotify }: AdminLiveSearchTabProps) {
  const [cfg, setCfg] = useState<SearchConfigState>(DEFAULT_STATE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [testQuery, setTestQuery] = useState('LM358');
  const [testCurrency, setTestCurrency] = useState<LiveCurrency>('RUB');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<LiveSearchResponse | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('search_config')
      .select('enabled, markup_percent, extra_lead_days, hide_supplier_names, show_prices, providers')
      .eq('id', 'main')
      .maybeSingle();

    if (!error && data) {
      const p = (data.providers ?? {}) as Partial<SearchConfigState['providers']>;
      setCfg({
        enabled: Boolean(data.enabled),
        markup_percent: Number(data.markup_percent) || 0,
        extra_lead_days: Number(data.extra_lead_days) || 0,
        hide_supplier_names: data.hide_supplier_names !== false,
        show_prices: data.show_prices !== false,
        providers: {
          nexar: { ...DEFAULT_STATE.providers.nexar, ...(p.nexar ?? {}) },
          oemsecrets: { ...DEFAULT_STATE.providers.oemsecrets, ...(p.oemsecrets ?? {}) },
          mouser: { ...DEFAULT_STATE.providers.mouser, ...(p.mouser ?? {}) },
          digikey: { ...DEFAULT_STATE.providers.digikey, ...(p.digikey ?? {}) },
          tme: { ...DEFAULT_STATE.providers.tme, ...(p.tme ?? {}) },
          element14: { ...DEFAULT_STATE.providers.element14, ...(p.element14 ?? {}) },
        },
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const updateProvider = (key: ProviderKey, patch: Partial<ProviderConfig>) => {
    setCfg((prev) => ({
      ...prev,
      providers: {
        ...prev.providers,
        [key]: { ...prev.providers[key], ...patch },
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from('search_config')
      .update({
        enabled: cfg.enabled,
        markup_percent: cfg.markup_percent,
        extra_lead_days: cfg.extra_lead_days,
        hide_supplier_names: cfg.hide_supplier_names,
        show_prices: cfg.show_prices,
        providers: cfg.providers,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 'main');
    setSaving(false);

    if (error) {
      onNotify(`Не удалось сохранить настройки: ${error.message}`, true);
      return;
    }
    onNotify('Настройки live-поиска сохранены. Изменения вступят в силу в течение 30 секунд.');
  };

  const handleTestSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (testQuery.trim().length < 2) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await searchGlobalWarehouses(testQuery.trim(), testCurrency, true);
      setTestResult(res);
      if (res.configuredProviders.length === 0) {
        onNotify('Пока не включён ни один провайдер с ключом. Добавьте хотя бы один API-ключ и сохраните.', true);
      } else {
        onNotify(`Найдено предложений: ${res.offers.length} за ${res.elapsedMs ?? 0} мс.`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Ошибка тестового поиска.', true);
    } finally {
      setTesting(false);
    }
  };

  const activeCount = PROVIDER_CARDS.filter((card) => {
    const p = cfg.providers[card.key];
    return Boolean(
      p.enabled && card.fields.every((f) => String(p[f.field] ?? '').trim().length > 0)
    );
  }).length;

  if (loading) {
    return (
      <div className="bg-white border border-[#DDE2EC] rounded-md p-6 text-xs text-[#64748B]">
        Загрузка настроек live-поиска...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
        {/* Global rules */}
        <section className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Настройки live-поиска по мировым складам
                </h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Подключённые ключи хранятся в закрытой таблице БД и используются только сервером
                  Cloudflare Worker — посетители сайта их не видят.
                </p>
              </div>
            </div>
            <span
              className={`text-xs font-medium px-2.5 py-1 rounded border ${
                activeCount > 0 && cfg.enabled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-[#92400E] border-amber-200'
              }`}
            >
              Активных источников: {activeCount} из {PROVIDER_CARDS.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div>
              <label htmlFor="ls-markup" className="block text-xs font-medium text-[#334155] mb-1">
                Ваша наценка, %
              </label>
              <input
                id="ls-markup"
                type="number"
                min={0}
                max={500}
                step={0.5}
                value={cfg.markup_percent}
                onChange={(e) =>
                  setCfg((prev) => ({
                    ...prev,
                    markup_percent: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full h-9 px-3 text-sm font-mono border border-[#C4CCDC] rounded bg-white"
              />
            </div>

            <div>
              <label htmlFor="ls-lead" className="block text-xs font-medium text-[#334155] mb-1">
                Добавка к сроку (дней)
              </label>
              <input
                id="ls-lead"
                type="number"
                min={0}
                max={120}
                value={cfg.extra_lead_days}
                onChange={(e) =>
                  setCfg((prev) => ({
                    ...prev,
                    extra_lead_days: Math.max(0, parseInt(e.target.value, 10) || 0),
                  }))
                }
                className="w-full h-9 px-3 text-sm font-mono border border-[#C4CCDC] rounded bg-white"
              />
            </div>

            <div className="sm:col-span-2 flex flex-col justify-center gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.enabled}
                  onChange={(e) => setCfg((prev) => ({ ...prev, enabled: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#102A83]"
                />
                <span className="font-medium">Включить live-поиск в каталоге сайта</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.hide_supplier_names}
                  onChange={(e) =>
                    setCfg((prev) => ({ ...prev, hide_supplier_names: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-[#102A83]"
                />
                <span>Скрывать названия поставщиков (показывать регион: США / Европа / Азия)</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.show_prices}
                  onChange={(e) => setCfg((prev) => ({ ...prev, show_prices: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#102A83]"
                />
                <span>Показывать расчётную цену с наценкой (RUB / USD / EUR)</span>
              </label>
            </div>
          </div>
        </section>

        {/* Provider API cards */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {PROVIDER_CARDS.map((card) => {
            const p = cfg.providers[card.key];
            const isReady = Boolean(
              p.enabled && card.fields.every((f) => String(p[f.field] ?? '').trim().length > 0)
            );
            return (
              <div
                key={card.key}
                className={`bg-white border rounded-md p-4 space-y-3 ${
                  isReady ? 'border-emerald-300' : 'border-[#DDE2EC]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#0F172A]">{card.name}</h3>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EEF2FB] text-[#102A83]">
                        {card.badge}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed">{card.coverage}</p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(p.enabled)}
                      onChange={(e) => updateProvider(card.key, { enabled: e.target.checked })}
                      className="w-4 h-4 rounded accent-[#102A83]"
                    />
                    Вкл.
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {card.fields.map((f) => (
                    <div key={String(f.field)} className={card.fields.length === 1 ? 'sm:col-span-2' : ''}>
                      <label className="block text-[11px] font-medium text-[#475569] mb-1">
                        {f.label}
                      </label>
                      <input
                        type={f.secret ? 'password' : 'text'}
                        value={String(p[f.field] ?? '')}
                        onChange={(e) => updateProvider(card.key, { [f.field]: e.target.value })}
                        placeholder={f.placeholder}
                        autoComplete="off"
                        className="w-full h-8 px-2.5 text-xs font-mono border border-[#C4CCDC] rounded bg-[#F8FAFC] focus:bg-white focus:border-[#102A83] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <a
                    href={card.signupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#102A83] hover:underline inline-flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3" />
                    Получить бесплатный ключ
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {isReady && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Готов к работе
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 rounded-md bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Сохранение...' : 'Сохранить настройки live-поиска'}
          </button>
        </div>
      </form>

      {/* Built-in live tester */}
      <section className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Globe className="w-4 h-4 text-[#102A83]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">Проверка live-поиска</h3>
        </div>

        <form onSubmit={(e) => void handleTestSearch(e)} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px] flex items-center">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={testQuery}
              onChange={(e) => setTestQuery(e.target.value)}
              placeholder="Напр. LM358 или STM32F103C8T6"
              className="w-full h-9 pl-9 pr-3 text-sm font-mono border border-[#C4CCDC] rounded bg-[#F6F7FA] focus:bg-white focus:border-[#102A83] focus:outline-none"
            />
          </div>
          <select
            value={testCurrency}
            onChange={(e) => setTestCurrency(e.target.value as LiveCurrency)}
            className="h-9 px-2.5 text-xs font-medium border border-[#C4CCDC] rounded bg-white"
          >
            <option value="RUB">RUB ₽</option>
            <option value="USD">USD $</option>
            <option value="EUR">EUR €</option>
          </select>
          <button
            type="submit"
            disabled={testing}
            className="h-9 px-4 rounded bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            {testing ? 'Поиск...' : 'Проверить'}
          </button>
        </form>

        {testResult && (
          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-[#475569]">
              <span>
                Провайдеры:{' '}
                <strong className="text-[#0F172A]">
                  {testResult.searchedProviders.length > 0
                    ? testResult.searchedProviders.join(', ')
                    : 'не настроены'}
                </strong>
              </span>
              <span>
                Предложений: <strong className="text-[#0F172A]">{testResult.offers.length}</strong>
              </span>
              {typeof testResult.elapsedMs === 'number' && <span>Время: {testResult.elapsedMs} мс</span>}
            </div>

            {testResult.errors.length > 0 && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-800 space-y-1">
                {testResult.errors.map((err, i) => (
                  <div key={i}>
                    <strong>{err.provider}:</strong> {err.message}
                  </div>
                ))}
              </div>
            )}

            {testResult.offers.length > 0 && (
              <div className="overflow-x-auto border border-[#DDE2EC] rounded">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#DDE2EC] text-[#64748B]">
                      <th className="py-1.5 px-3">Артикул / Бренд</th>
                      <th className="py-1.5 px-3">Склад</th>
                      <th className="py-1.5 px-3">Остаток</th>
                      <th className="py-1.5 px-3">Срок</th>
                      <th className="py-1.5 px-3 text-right">Цена (с наценкой)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F6]">
                    {testResult.offers.slice(0, 8).map((o) => (
                      <tr key={o.id}>
                        <td className="py-1.5 px-3">
                          <span className="font-mono font-semibold text-[#102A83]">{o.partNumber}</span>
                          <span className="text-[#64748B] ml-1.5">{o.manufacturer}</span>
                        </td>
                        <td className="py-1.5 px-3 text-[#334155]">{o.warehouseLabel}</td>
                        <td className="py-1.5 px-3 font-mono tabular-nums">{o.stock} шт.</td>
                        <td className="py-1.5 px-3">{o.leadTimeLabel}</td>
                        <td className="py-1.5 px-3 font-mono font-semibold text-right tabular-nums">
                          {formatCurrencyPrice(o.unitPrice, o.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Database,
  ExternalLink,
  Factory,
  Lock,
  LogOut,
  Newspaper,
  Package,
  Save,
} from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminNewsTab } from '../components/admin/AdminNewsTab';
import { AdminVendorsTab } from '../components/admin/AdminVendorsTab';
import { AdminCompanyTab } from '../components/admin/AdminCompanyTab';
import { AdminBackupTab } from '../components/admin/AdminBackupTab';

type TabKey = 'products' | 'news' | 'vendors' | 'company' | 'backup';

const DEMO_PASSWORD = 'compotrade2026';

export function AdminPage() {
  usePageMeta(
    'Панель администратора — ООО «Компотрейд»',
    'Управление товарами, новостями, производителями и реквизитами портала ООО «Компотрейд».'
  );

  const { mode: contentMode, hasLocalChanges, saveToServer, products, news, vendors } =
    useContent();
  const [authMode, setAuthMode] = useState<'checking' | 'server' | 'demo'>('checking');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [csrfToken, setCsrfToken] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('products');
  const [banner, setBanner] = useState<{ msg: string; isError?: boolean } | null>(null);
  const [isSavingServer, setIsSavingServer] = useState(false);

  const notify = (msg: string, isError = false) => {
    setBanner({ msg, isError });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/admin.php?action=me', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!active) return;
        const ct = res.headers.get('content-type') ?? '';
        if (ct.includes('application/json')) {
          const data = (await res.json()) as { authenticated?: boolean; csrfToken?: string };
          setAuthMode('server');
          if (data.authenticated) {
            setIsAuthenticated(true);
            setCsrfToken(data.csrfToken ?? '');
          }
        } else {
          setAuthMode('demo');
        }
      })
      .catch(() => {
        if (active) setAuthMode('demo');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (authMode === 'server') {
      try {
        const res = await fetch('/api/admin.php?action=login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json()) as { ok?: boolean; csrfToken?: string; message?: string };
        if (!res.ok || !data.ok) {
          setLoginError(data.message ?? 'Неверный пароль.');
          return;
        }
        setCsrfToken(data.csrfToken ?? '');
        setIsAuthenticated(true);
        setPassword('');
      } catch {
        setLoginError('Не удалось связаться с /api/admin.php.');
      }
      return;
    }

    if (password === DEMO_PASSWORD) {
      setIsAuthenticated(true);
      setPassword('');
    } else {
      setLoginError(`Для демо-режима введите пароль: ${DEMO_PASSWORD}`);
    }
  };

  const handleLogout = async () => {
    if (authMode === 'server') {
      await fetch('/api/admin.php?action=logout', {
        method: 'POST',
        credentials: 'same-origin',
      }).catch(() => {});
    }
    setIsAuthenticated(false);
    setCsrfToken('');
  };

  const handleServerSave = async () => {
    setIsSavingServer(true);
    const result = await saveToServer(csrfToken);
    notify(result.message, !result.ok);
    setIsSavingServer(false);
  };

  if (authMode === 'checking') {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 text-sm text-[#475569]">
        Проверка подключения к серверу управления...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="max-w-md mx-auto bg-white border border-[#DDE2EC] rounded-md p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">Панель администратора</h1>
              <p className="text-xs text-[#64748B]">
                {authMode === 'server'
                  ? 'Защищённый режим (PHP 8 сервер)'
                  : 'Демо-режим (сохранение в браузере + экспорт JSON)'}
              </p>
            </div>
          </div>

          {authMode === 'demo' && (
            <div className="p-3 rounded bg-[#EEF2FB] border border-[#C4CCDC] text-xs text-[#334155] leading-relaxed">
              На статическом хостинге (GitHub Pages) все правки сохраняются в вашем браузере для
              мгновенной проверки, а готовый файл <span className="font-mono">content.json</span>{' '}
              можно скачать и загрузить на боевой сервер. Пароль демо-доступа:{' '}
              <span className="font-mono font-semibold text-[#102A83]">{DEMO_PASSWORD}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-pass" className="block text-xs font-medium text-[#334155] mb-1">
                Пароль администратора
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Введите пароль"
                className="w-full h-10 px-3 text-sm border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
              />
            </div>

            {loginError && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full h-10 rounded-md bg-[#102A83] hover:bg-[#0B1E61] text-white text-sm font-semibold cursor-pointer"
            >
              Войти
            </button>

            {authMode === 'demo' && (
              <button
                type="button"
                onClick={() => setIsAuthenticated(true)}
                className="w-full h-9 rounded-md border border-[#C4CCDC] text-xs font-medium text-[#0F172A] hover:bg-[#F6F7FA] cursor-pointer"
              >
                Открыть демо-панель в 1 клик
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode; count?: number }> = [
    { key: 'products', label: 'Товары', icon: <Package className="w-4 h-4" />, count: products.length },
    { key: 'news', label: 'Новости', icon: <Newspaper className="w-4 h-4" />, count: news.length },
    { key: 'vendors', label: 'Бренды', icon: <Factory className="w-4 h-4" />, count: vendors.length },
    { key: 'company', label: 'Компания', icon: <Building2 className="w-4 h-4" /> },
    { key: 'backup', label: 'Импорт / Экспорт', icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top admin bar */}
      <div className="bg-white border border-[#DDE2EC] rounded-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-[#0F172A]">Управление сайтом</h1>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                authMode === 'server'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-[#FEF3C7] text-[#92400E] border-amber-200'
              }`}
            >
              {authMode === 'server' ? 'Серверный режим PHP' : 'Демо-режим (браузер)'}
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            {authMode === 'server' && hasLocalChanges
              ? 'Есть несохранённые изменения — нажмите «Сохранить на сервер».'
              : 'Добавляйте товары, новости, бренды и обновляйте реквизиты компании.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {authMode === 'server' && (
            <button
              type="button"
              disabled={isSavingServer}
              onClick={() => void handleServerSave()}
              className="h-9 px-3.5 rounded bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {isSavingServer ? 'Сохранение...' : 'Сохранить на сервер'}
            </button>
          )}
          <Link
            to="/"
            className="h-9 px-3 rounded border border-[#C4CCDC] bg-white hover:bg-[#F6F7FA] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Открыть сайт
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="h-9 px-3 rounded border border-[#DDE2EC] text-xs font-medium text-[#475569] hover:text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Выйти
          </button>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`p-3 rounded-md border text-xs font-medium ${
            banner.isError
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {banner.msg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#DDE2EC] pb-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`h-9 px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === t.key
                ? 'bg-[#102A83] text-white'
                : 'bg-white border border-[#DDE2EC] text-[#334155] hover:border-[#102A83]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
            {typeof t.count === 'number' && (
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded tabular-nums ${
                  activeTab === t.key ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'products' && (
        <AdminProductsTab
          mode={contentMode === 'server' && authMode === 'server' ? 'server' : 'static'}
          csrfToken={csrfToken}
          onNotify={notify}
        />
      )}
      {activeTab === 'news' && <AdminNewsTab onNotify={notify} />}
      {activeTab === 'vendors' && <AdminVendorsTab onNotify={notify} />}
      {activeTab === 'company' && <AdminCompanyTab onNotify={notify} />}
      {activeTab === 'backup' && <AdminBackupTab onNotify={notify} />}
    </div>
  );
}

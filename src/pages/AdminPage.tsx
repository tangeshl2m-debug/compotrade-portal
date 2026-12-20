import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Database,
  ExternalLink,
  Factory,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Newspaper,
  Package,
  Save,
  UserPlus,
} from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { useOrders } from '../context/OrdersContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminNewsTab } from '../components/admin/AdminNewsTab';
import { AdminVendorsTab } from '../components/admin/AdminVendorsTab';
import { AdminCompanyTab } from '../components/admin/AdminCompanyTab';
import { AdminBackupTab } from '../components/admin/AdminBackupTab';

type TabKey = 'orders' | 'products' | 'news' | 'vendors' | 'company' | 'backup';
type LoginMethod = 'password' | 'otp' | 'register';

// SHA-256 fallback account used only in static preview mode (GitHub Pages without PHP).
const STATIC_ADMIN_EMAIL = 'info@compotrade.ru';
const STATIC_PASSWORD_SHA256 = '677998d46989c986b40d729ae1a7a981cd14456cb0b1d410a29cf6e1d3e890e4';
const STATIC_ADMINS_KEY = 'compotrade_admin_users_v1';

interface LocalAdminUser {
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

function loadLocalAdmins(): LocalAdminUser[] {
  try {
    const raw = window.localStorage.getItem(STATIC_ADMINS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await window.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function AdminPage() {
  usePageMeta(
    'Панель администратора — ООО «Компотрейд»',
    'Закрытый раздел управления заявками, товарами, новостями, производителями и реквизитами ООО «Компотрейд».'
  );

  const { mode: contentMode, hasLocalChanges, saveToServer, products, news, vendors } =
    useContent();
  const { orders, newOrdersCount, loadServerOrders } = useOrders();

  const [authMode, setAuthMode] = useState<'checking' | 'server' | 'demo'>('checking');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [adminEmailDisplay, setAdminEmailDisplay] = useState('');
  const [csrfToken, setCsrfToken] = useState('');

  const [loginMethod, setLoginMethod] = useState<LoginMethod>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpInfo, setOtpInfo] = useState<string | null>(null);

  // Registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPassword2, setRegPassword2] = useState('');
  const [regInvite, setRegInvite] = useState('');
  const [regCodeSent, setRegCodeSent] = useState(false);
  const [regCode, setRegCode] = useState('');
  const [regInfo, setRegInfo] = useState<string | null>(null);

  const [loginError, setLoginError] = useState<string | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('orders');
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
          const data = (await res.json()) as {
            authenticated?: boolean;
            csrfToken?: string;
            email?: string;
          };
          setAuthMode('server');
          if (data.authenticated) {
            setIsAuthenticated(true);
            setCsrfToken(data.csrfToken ?? '');
            setAdminEmailDisplay(data.email ?? '');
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

  useEffect(() => {
    if (isAuthenticated && authMode === 'server') {
      void loadServerOrders();
    }
  }, [isAuthenticated, authMode, loadServerOrders]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setLoginError('Укажите электронную почту и пароль.');
      return;
    }

    setIsAuthBusy(true);
    try {
      if (authMode === 'server') {
        const res = await fetch('/api/admin.php?action=login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          csrfToken?: string;
          email?: string;
          message?: string;
        };
        if (!res.ok || !data.ok) {
          setLoginError(data.message ?? 'Неверная почта или пароль.');
          return;
        }
        setCsrfToken(data.csrfToken ?? '');
        setAdminEmailDisplay(data.email ?? cleanEmail);
        setIsAuthenticated(true);
        setPassword('');
        return;
      }

      // Static preview: match default admin OR any admin registered in this browser
      const enteredHash = await sha256Hex(password);
      const localAdmins = loadLocalAdmins();
      const matchedLocal = localAdmins.find(
        (u) => u.email.toLowerCase() === cleanEmail && u.passwordHash === enteredHash
      );
      if (
        matchedLocal ||
        (cleanEmail === STATIC_ADMIN_EMAIL && enteredHash === STATIC_PASSWORD_SHA256)
      ) {
        setAdminEmailDisplay(cleanEmail);
        setIsAuthenticated(true);
        setPassword('');
      } else {
        setLoginError('Неверная почта или пароль администратора.');
      }
    } catch {
      setLoginError('Ошибка соединения при авторизации.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setOtpInfo(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setLoginError('Введите электронную почту администратора.');
      return;
    }

    if (authMode !== 'server') {
      setLoginError(
        'Отправка одноразовых кодов на почту работает после размещения на PHP 8 сервере compotrade.ru. В режиме предпросмотра используйте вход по почте и паролю или регистрацию.'
      );
      return;
    }

    setIsAuthBusy(true);
    try {
      const res = await fetch('/api/admin.php?action=request_code', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setLoginError(data.message ?? 'Не удалось отправить код.');
        return;
      }
      setOtpSent(true);
      setOtpInfo(
        data.message ?? 'Если адрес зарегистрирован, на него отправлен 6-значный код.'
      );
    } catch {
      setLoginError('Ошибка соединения с сервером авторизации.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = otpCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setLoginError('Введите 6-значный код из письма.');
      return;
    }

    setIsAuthBusy(true);
    try {
      const res = await fetch('/api/admin.php?action=verify_code', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, code: cleanCode }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        csrfToken?: string;
        email?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setLoginError(data.message ?? 'Неверный код подтверждения.');
        return;
      }
      setCsrfToken(data.csrfToken ?? '');
      setAdminEmailDisplay(data.email ?? cleanEmail);
      setIsAuthenticated(true);
      setOtpCode('');
      setOtpSent(false);
    } catch {
      setLoginError('Ошибка проверки кода.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setRegInfo(null);

    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setLoginError('Укажите имя и корректный адрес электронной почты.');
      return;
    }
    if (regPassword.length < 8) {
      setLoginError('Пароль должен содержать минимум 8 символов.');
      return;
    }
    if (regPassword !== regPassword2) {
      setLoginError('Введённые пароли не совпадают.');
      return;
    }

    setIsAuthBusy(true);
    try {
      if (authMode === 'server') {
        const res = await fetch('/api/admin.php?action=register_request', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            email: cleanEmail,
            password: regPassword,
            invite_code: regInvite.trim(),
          }),
        });
        const data = (await res.json()) as { ok?: boolean; message?: string };
        if (!res.ok || !data.ok) {
          setLoginError(data.message ?? 'Не удалось начать регистрацию.');
          return;
        }
        setRegCodeSent(true);
        setRegInfo(data.message ?? `На ${cleanEmail} отправлен 6-значный код подтверждения.`);
        return;
      }

      // Static preview registration stored locally in browser (SHA-256 hash)
      const existing = loadLocalAdmins();
      if (
        cleanEmail === STATIC_ADMIN_EMAIL ||
        existing.some((u) => u.email.toLowerCase() === cleanEmail)
      ) {
        setLoginError('Администратор с такой почтой уже зарегистрирован.');
        return;
      }
      const passwordHash = await sha256Hex(regPassword);
      const nextUsers: LocalAdminUser[] = [
        ...existing,
        { name: cleanName, email: cleanEmail, passwordHash, createdAt: new Date().toISOString() },
      ];
      window.localStorage.setItem(STATIC_ADMINS_KEY, JSON.stringify(nextUsers));
      setAdminEmailDisplay(cleanEmail);
      setIsAuthenticated(true);
      setRegPassword('');
      setRegPassword2('');
      notify(`Аккаунт администратора ${cleanEmail} создан (предпросмотр).`);
    } catch {
      setLoginError('Ошибка при регистрации.');
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleVerifyRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanCode = regCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setLoginError('Введите 6-значный код подтверждения из письма.');
      return;
    }

    setIsAuthBusy(true);
    try {
      const res = await fetch('/api/admin.php?action=register_verify', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, code: cleanCode }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        csrfToken?: string;
        email?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setLoginError(data.message ?? 'Неверный код подтверждения.');
        return;
      }
      setCsrfToken(data.csrfToken ?? '');
      setAdminEmailDisplay(data.email ?? cleanEmail);
      setIsAuthenticated(true);
      setRegCode('');
      setRegCodeSent(false);
      setRegPassword('');
      setRegPassword2('');
      notify('Почта подтверждена, аккаунт администратора создан.');
    } catch {
      setLoginError('Ошибка подтверждения регистрации.');
    } finally {
      setIsAuthBusy(false);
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
    setAdminEmailDisplay('');
    setCsrfToken('');
    setOtpSent(false);
    setOtpCode('');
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
        Проверка доступа...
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
                Управление заявками, каталогом, новостями и реквизитами
              </p>
            </div>
          </div>

          {/* 3-way auth switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#F1F4F9] border border-[#DDE2EC]">
            <button
              type="button"
              onClick={() => {
                setLoginMethod('password');
                setLoginError(null);
                setOtpInfo(null);
                setRegInfo(null);
              }}
              className={`h-8 rounded text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                loginMethod === 'password'
                  ? 'bg-white text-[#102A83] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <KeyRound className="w-3 h-3 shrink-0" />
              <span>Вход</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMethod('otp');
                setLoginError(null);
                setOtpInfo(null);
                setRegInfo(null);
              }}
              className={`h-8 rounded text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                loginMethod === 'otp'
                  ? 'bg-white text-[#102A83] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Mail className="w-3 h-3 shrink-0" />
              <span>По коду</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMethod('register');
                setLoginError(null);
                setOtpInfo(null);
                setRegInfo(null);
              }}
              className={`h-8 rounded text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                loginMethod === 'register'
                  ? 'bg-white text-[#102A83] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <UserPlus className="w-3 h-3 shrink-0" />
              <span>Регистрация</span>
            </button>
          </div>

          {loginMethod === 'password' && (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-[#334155] mb-1">
                  Электронная почта
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@compotrade.ru"
                  className="w-full h-10 px-3 text-sm border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-pass" className="block text-xs font-medium text-[#334155] mb-1">
                  Пароль
                </label>
                <input
                  id="admin-pass"
                  type="password"
                  autoComplete="current-password"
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
                disabled={isAuthBusy}
                className="w-full h-10 rounded-md bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {isAuthBusy ? 'Проверка...' : 'Войти'}
              </button>
            </form>
          )}

          {loginMethod === 'otp' && (
            <div className="space-y-4">
              <form onSubmit={handleRequestOtp} className="space-y-3">
                <div>
                  <label htmlFor="admin-otp-email" className="block text-xs font-medium text-[#334155] mb-1">
                    Почта администратора
                  </label>
                  <input
                    id="admin-otp-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@compotrade.ru"
                    className="w-full h-10 px-3 text-sm border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isAuthBusy}
                  className="w-full h-10 rounded-md bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {isAuthBusy ? 'Отправка...' : otpSent ? 'Отправить код повторно' : 'Получить код на почту'}
                </button>
              </form>

              {otpInfo && (
                <div className="p-2.5 rounded bg-[#EEF2FB] border border-[#C4CCDC] text-xs text-[#334155]">
                  {otpInfo}
                </div>
              )}

              {otpSent && (
                <form onSubmit={handleVerifyOtp} className="space-y-3 pt-2 border-t border-[#EEF1F6]">
                  <div>
                    <label htmlFor="admin-otp-code" className="block text-xs font-medium text-[#334155] mb-1">
                      Одноразовый 6-значный код
                    </label>
                    <input
                      id="admin-otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full h-10 px-3 text-center font-mono tracking-[0.35em] text-base border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isAuthBusy}
                    className="w-full h-10 rounded-md bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {isAuthBusy ? 'Проверка...' : 'Подтвердить код и войти'}
                  </button>
                </form>
              )}

              {loginError && (
                <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                  {loginError}
                </div>
              )}
            </div>
          )}

          {loginMethod === 'register' && (
            <div className="space-y-4">
              {!regCodeSent ? (
                <form onSubmit={handleRegisterSubmit} className="space-y-3">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-[#334155] mb-1">
                      Имя / ФИО <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Иван Петров"
                      className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-[#334155] mb-1">
                      Электронная почта <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="manager@compotrade.ru"
                      className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="reg-pass" className="block text-xs font-medium text-[#334155] mb-1">
                        Пароль (от 8) <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="reg-pass"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-pass2" className="block text-xs font-medium text-[#334155] mb-1">
                        Повтор пароля <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="reg-pass2"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={regPassword2}
                        onChange={(e) => setRegPassword2(e.target.value)}
                        className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                      />
                    </div>
                  </div>
                  {authMode === 'server' && (
                    <div>
                      <label htmlFor="reg-invite" className="block text-xs font-medium text-[#334155] mb-1">
                        Код приглашения
                      </label>
                      <input
                        id="reg-invite"
                        type="text"
                        value={regInvite}
                        onChange={(e) => setRegInvite(e.target.value)}
                        placeholder="Запросите у владельца сайта"
                        className="w-full h-9 px-3 text-sm font-mono border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                      />
                    </div>
                  )}

                  {loginError && (
                    <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                      {loginError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isAuthBusy}
                    className="w-full h-10 rounded-md bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {isAuthBusy
                      ? 'Обработка...'
                      : authMode === 'server'
                      ? 'Отправить код подтверждения'
                      : 'Зарегистрироваться'}
                  </button>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    {authMode === 'server'
                      ? 'Для защиты панели на почту придёт 6-значный код подтверждения. Для добавления новых администраторов требуется код приглашения из api/config.php.'
                      : 'В режиме предпросмотра (GitHub Pages) аккаунт сохраняется в вашем браузере для проверки входа.'}
                  </p>
                </form>
              ) : (
                <form onSubmit={handleVerifyRegistration} className="space-y-3">
                  {regInfo && (
                    <div className="p-2.5 rounded bg-[#EEF2FB] border border-[#C4CCDC] text-xs text-[#334155]">
                      {regInfo}
                    </div>
                  )}
                  <div>
                    <label htmlFor="reg-code" className="block text-xs font-medium text-[#334155] mb-1">
                      Код из письма
                    </label>
                    <input
                      id="reg-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={regCode}
                      onChange={(e) => setRegCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full h-10 px-3 text-center font-mono tracking-[0.35em] text-base border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  {loginError && (
                    <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                      {loginError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isAuthBusy}
                    className="w-full h-10 rounded-md bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {isAuthBusy ? 'Проверка...' : 'Подтвердить и создать аккаунт'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegCodeSent(false);
                      setRegCode('');
                    }}
                    className="w-full text-xs text-[#475569] hover:text-[#102A83] cursor-pointer"
                  >
                    Изменить почту
                  </button>
                </form>
              )}
            </div>
          )}

          <p className="text-[11px] text-[#64748B] text-center leading-relaxed pt-1 border-t border-[#EEF1F6]">
            Обычные посетители не имеют доступа к изменению каталога и загрузке файлов.
          </p>
        </div>
      </div>
    );
  }

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: React.ReactNode;
    count?: number;
    highlight?: boolean;
  }> = [
    {
      key: 'orders',
      label: 'Заявки',
      icon: <Inbox className="w-4 h-4" />,
      count: newOrdersCount > 0 ? newOrdersCount : orders.length,
      highlight: newOrdersCount > 0,
    },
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
              {authMode === 'server' ? 'Серверный режим PHP' : 'Предпросмотр (браузер)'}
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            {adminEmailDisplay && <span className="font-mono text-[#334155] mr-2">{adminEmailDisplay}</span>}
            {authMode === 'server' && hasLocalChanges
              ? 'Есть несохранённые изменения — нажмите «Сохранить на сервер».'
              : 'Только администратор может обрабатывать заявки и редактировать каталог.'}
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
                  t.highlight
                    ? 'bg-[#D97706] text-white'
                    : activeTab === t.key
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'orders' && (
        <AdminOrdersTab
          mode={authMode === 'server' ? 'server' : 'demo'}
          csrfToken={csrfToken}
          onNotify={notify}
        />
      )}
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

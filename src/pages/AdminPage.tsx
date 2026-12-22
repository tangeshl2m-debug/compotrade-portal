import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Cloud,
  Database,
  ExternalLink,
  Factory,
  Globe,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Newspaper,
  Package,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useContent } from '../context/ContentContext';
import { useOrders } from '../context/OrdersContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { supabase } from '../lib/supabase';
import { AdminOrdersTab } from '../components/admin/AdminOrdersTab';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminNewsTab } from '../components/admin/AdminNewsTab';
import { AdminVendorsTab } from '../components/admin/AdminVendorsTab';
import { AdminCompanyTab } from '../components/admin/AdminCompanyTab';
import { AdminAccessTab } from '../components/admin/AdminAccessTab';
import { AdminLiveSearchTab } from '../components/admin/AdminLiveSearchTab';
import { AdminBackupTab } from '../components/admin/AdminBackupTab';

type TabKey = 'orders' | 'products' | 'news' | 'vendors' | 'company' | 'live_search' | 'access' | 'backup';
type LoginMethod = 'password' | 'otp' | 'register';

const PENDING_CLAIM_KEY = 'compotrade_pending_admin_claim';

function getAdminRedirectUrl(): string {
  const base = import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${window.location.origin}${base}/admin`;
}

function translateAuthError(msg: string): string {
  const low = msg.toLowerCase();
  if (low.includes('invalid login credentials')) return 'Неверная почта или пароль.';
  if (low.includes('email not confirmed')) return 'Почта ещё не подтверждена. Откройте письмо или введите код подтверждения.';
  if (low.includes('user already registered')) return 'Этот email уже зарегистрирован. Перейдите во вкладку «Вход».';
  if (low.includes('rate limit') || low.includes('security purposes')) return 'Слишком частые запросы. Подождите минуту и повторите.';
  if (low.includes('token has expired') || low.includes('invalid token')) return 'Неверный или истекший код подтверждения.';
  if (low.includes('signups not allowed')) return 'Регистрация временно отключена на сервере.';
  return msg;
}

export function AdminPage() {
  usePageMeta(
    'Панель администратора — ООО «Компотрейд»',
    'Закрытый раздел управления заявками, товарами, новостями, производителями и реквизитами ООО «Компотрейд».'
  );

  const {
    syncStatus,
    syncError,
    saveToCloud,
    products,
    news,
    vendors,
  } = useContent();
  const { orders, newOrdersCount, loadServerOrders } = useOrders();

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [adminEmailDisplay, setAdminEmailDisplay] = useState('');
  const [hasExistingAdmins, setHasExistingAdmins] = useState<boolean | null>(null);

  const [loginMethod, setLoginMethod] = useState<LoginMethod>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpInfo, setOtpInfo] = useState<string | null>(null);

  // Registration & claim state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPassword2, setRegPassword2] = useState('');
  const [regInvite, setRegInvite] = useState('');
  const [regPendingConfirm, setRegPendingConfirm] = useState(false);
  const [regCode, setRegCode] = useState('');
  const [regInfo, setRegInfo] = useState<string | null>(null);

  const [claimName, setClaimName] = useState('');
  const [claimInvite, setClaimInvite] = useState('');

  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthBusy, setIsAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('orders');
  const [banner, setBanner] = useState<{ msg: string; isError?: boolean } | null>(null);
  const [isSyncingNow, setIsSyncingNow] = useState(false);

  const notify = useCallback((msg: string, isError = false) => {
    setBanner({ msg, isError });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  }, []);

  const refreshRegistrationStatus = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_registration_status');
    if (!error && data && typeof data === 'object') {
      const hasAdmins = Boolean((data as { has_admins?: boolean }).has_admins);
      setHasExistingAdmins(hasAdmins);
    }
  }, []);

  const tryClaimAdmin = useCallback(
    async (fullName: string, inviteCode: string): Promise<{ ok: boolean; message?: string }> => {
      const { data, error } = await supabase.rpc('claim_admin_access', {
        p_full_name: fullName,
        p_invite_code: inviteCode,
      });
      if (error) {
        return { ok: false, message: error.message };
      }
      const res = data as { ok?: boolean; message?: string; is_owner?: boolean };
      if (!res?.ok) {
        return { ok: false, message: res?.message ?? 'Не удалось активировать доступ администратора.' };
      }
      window.sessionStorage.removeItem(PENDING_CLAIM_KEY);
      setIsAdminUser(true);
      setHasExistingAdmins(true);
      return { ok: true };
    },
    []
  );

  const verifyCurrentSession = useCallback(async () => {
    const { data: sessData } = await supabase.auth.getSession();
    const session = sessData.session;
    if (!session) {
      setHasSession(false);
      setIsAdminUser(false);
      setAdminEmailDisplay('');
      setCheckingSession(false);
      return;
    }

    setHasSession(true);
    setAdminEmailDisplay(session.user.email ?? '');

    const { data: adminCheck } = await supabase.rpc('is_admin');
    if (adminCheck === true) {
      setIsAdminUser(true);
      setCheckingSession(false);
      return;
    }

    // Attempt automatic claim if user just completed email confirmation in same tab
    try {
      const rawPending = window.sessionStorage.getItem(PENDING_CLAIM_KEY);
      if (rawPending) {
        const pending = JSON.parse(rawPending) as { fullName?: string; inviteCode?: string };
        const claimRes = await tryClaimAdmin(pending.fullName ?? '', pending.inviteCode ?? '');
        if (claimRes.ok) {
          notify('Доступ администратора активирован.');
          setCheckingSession(false);
          return;
        }
      }
    } catch {
      // fall through to manual claim screen
    }

    setClaimName((session.user.user_metadata?.full_name as string) ?? '');
    setIsAdminUser(false);
    setCheckingSession(false);
  }, [tryClaimAdmin, notify]);

  useEffect(() => {
    void refreshRegistrationStatus();
    void verifyCurrentSession();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
        void verifyCurrentSession();
        void refreshRegistrationStatus();
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [verifyCurrentSession, refreshRegistrationStatus]);

  useEffect(() => {
    if (isAdminUser) {
      void loadServerOrders();
    }
  }, [isAdminUser, loadServerOrders]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        setAuthError(translateAuthError(error.message));
        return;
      }
      setPassword('');
      await verifyCurrentSession();
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setOtpInfo(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setAuthError('Введите почту администратора.');
      return;
    }

    setIsAuthBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: getAdminRedirectUrl(),
        },
      });
      if (error) {
        setAuthError(translateAuthError(error.message));
        return;
      }
      setOtpSent(true);
      setOtpInfo(
        `На почту ${cleanEmail} отправлена ссылка для входа и/или одноразовый код. Введите код ниже или перейдите по ссылке из письма.`
      );
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const token = otpCode.replace(/\D/g, '');
    if (token.length < 6) {
      setAuthError('Введите 6-значный код из письма.');
      return;
    }

    setIsAuthBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token,
        type: 'email',
      });
      if (error) {
        setAuthError(translateAuthError(error.message));
        return;
      }
      setOtpCode('');
      setOtpSent(false);
      await verifyCurrentSession();
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setRegInfo(null);

    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Укажите имя и корректный email.');
      return;
    }
    if (regPassword.length < 8) {
      setAuthError('Пароль должен содержать минимум 8 символов.');
      return;
    }
    if (regPassword !== regPassword2) {
      setAuthError('Пароли не совпадают.');
      return;
    }
    if (hasExistingAdmins === true && !regInvite.trim()) {
      setAuthError('Для добавления нового администратора введите код приглашения.');
      return;
    }

    setIsAuthBusy(true);
    try {
      window.sessionStorage.setItem(
        PENDING_CLAIM_KEY,
        JSON.stringify({ fullName: cleanName, inviteCode: regInvite.trim() })
      );

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: regPassword,
        options: {
          emailRedirectTo: getAdminRedirectUrl(),
          data: { full_name: cleanName },
        },
      });
      if (error) {
        setAuthError(translateAuthError(error.message));
        return;
      }

      if (data.session) {
        const claimRes = await tryClaimAdmin(cleanName, regInvite.trim());
        if (!claimRes.ok) {
          setAuthError(claimRes.message ?? 'Ошибка активации прав администратора.');
          return;
        }
        setRegPassword('');
        setRegPassword2('');
        notify('Аккаунт администратора создан. Теперь вы можете входить с любого устройства.');
        await verifyCurrentSession();
      } else {
        setRegPendingConfirm(true);
        setRegInfo(
          `Письмо с подтверждением отправлено на ${cleanEmail}. Перейдите по ссылке в письме (или введите код подтверждения ниже), чтобы завершить регистрацию.`
        );
      }
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleVerifySignupCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const token = regCode.replace(/\D/g, '');
    if (token.length < 6) {
      setAuthError('Введите код подтверждения из письма.');
      return;
    }

    setIsAuthBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: regEmail.trim().toLowerCase(),
        token,
        type: 'signup',
      });
      if (error) {
        setAuthError(translateAuthError(error.message));
        return;
      }
      const claimRes = await tryClaimAdmin(regName.trim(), regInvite.trim());
      if (!claimRes.ok) {
        setAuthError(claimRes.message ?? 'Неверный код приглашения.');
        return;
      }
      setRegPendingConfirm(false);
      setRegCode('');
      setRegPassword('');
      setRegPassword2('');
      notify('Почта подтверждена! Теперь вы можете входить в админку с любого устройства.');
      await verifyCurrentSession();
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleManualClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthBusy(true);
    try {
      const res = await tryClaimAdmin(claimName.trim(), claimInvite.trim());
      if (!res.ok) {
        setAuthError(res.message ?? 'Не удалось активировать доступ.');
        return;
      }
      notify('Права администратора активированы.');
      await loadServerOrders();
    } finally {
      setIsAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setHasSession(false);
    setIsAdminUser(false);
    setAdminEmailDisplay('');
    setOtpSent(false);
    setOtpCode('');
  };

  const handleManualCloudSync = async () => {
    setIsSyncingNow(true);
    const res = await saveToCloud();
    notify(res.message, !res.ok);
    setIsSyncingNow(false);
  };

  if (checkingSession) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 text-sm text-[#475569]">
        Проверка облачной сессии...
      </div>
    );
  }

  // User confirmed email / signed in, but is not yet registered in admin_users
  if (hasSession && !isAdminUser) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="max-w-md mx-auto bg-white border border-[#DDE2EC] rounded-md p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0F172A]">Активация прав администратора</h1>
              <p className="text-xs font-mono text-[#64748B] break-all">{adminEmailDisplay}</p>
            </div>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">
            {hasExistingAdmins === false
              ? 'На сайте ещё нет ни одного администратора. Нажмите кнопку ниже, чтобы стать владельцем панели управления.'
              : 'Введите код приглашения, выданный действующим администратором (вкладка «Доступ»).'}
          </p>

          <form onSubmit={handleManualClaim} className="space-y-3">
            <div>
              <label htmlFor="claim-name" className="block text-xs font-medium text-[#334155] mb-1">
                Ваше имя / ФИО
              </label>
              <input
                id="claim-name"
                type="text"
                required
                value={claimName}
                onChange={(e) => setClaimName(e.target.value)}
                placeholder="Иван Петров"
                className="w-full h-9 px-3 text-sm border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
              />
            </div>

            {hasExistingAdmins !== false && (
              <div>
                <label htmlFor="claim-invite" className="block text-xs font-medium text-[#334155] mb-1">
                  Код приглашения
                </label>
                <input
                  id="claim-invite"
                  type="text"
                  required
                  value={claimInvite}
                  onChange={(e) => setClaimInvite(e.target.value)}
                  placeholder="CT-XXXXXXXX"
                  className="w-full h-9 px-3 text-sm font-mono border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                />
              </div>
            )}

            {authError && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthBusy}
              className="w-full h-10 rounded-md bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {isAuthBusy ? 'Активация...' : 'Активировать доступ администратора'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            Выйти из аккаунта
          </button>
        </div>
      </div>
    );
  }

  // Unauthenticated login / OTP / registration card
  if (!isAdminUser) {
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
                Облачный вход — работает с любого устройства
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#F1F4F9] border border-[#DDE2EC]">
            <button
              type="button"
              onClick={() => {
                setLoginMethod('password');
                setAuthError(null);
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
                setAuthError(null);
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
                setAuthError(null);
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

              {authError && (
                <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={isAuthBusy}
                className="w-full h-10 rounded-md bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {isAuthBusy ? 'Вход...' : 'Войти'}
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
                  {isAuthBusy ? 'Отправка...' : otpSent ? 'Отправить повторно' : 'Отправить ссылку / код'}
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
                      Код из письма
                    </label>
                    <input
                      id="admin-otp-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      placeholder="000000"
                      className="w-full h-10 px-3 text-center font-mono tracking-[0.35em] text-base border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isAuthBusy}
                    className="w-full h-10 rounded-md bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {isAuthBusy ? 'Проверка...' : 'Подтвердить и войти'}
                  </button>
                </form>
              )}

              {authError && (
                <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                  {authError}
                </div>
              )}
            </div>
          )}

          {loginMethod === 'register' && (
            <div className="space-y-4">
              {!regPendingConfirm ? (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div
                    className={`p-2.5 rounded border text-xs leading-relaxed ${
                      hasExistingAdmins === false
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-[#EEF2FB] border-[#C4CCDC] text-[#334155]'
                    }`}
                  >
                    {hasExistingAdmins === false
                      ? 'Первичная регистрация владельца сайта: код приглашения не требуется. После создания аккаунта доступ будет работать с любого устройства.'
                      : 'Для регистрации дополнительного администратора потребуется код приглашения (вкладка «Доступ» у владельца).'}
                  </div>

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
                      placeholder="name@company.ru"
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
                  {hasExistingAdmins === true && (
                    <div>
                      <label htmlFor="reg-invite" className="block text-xs font-medium text-[#334155] mb-1">
                        Код приглашения <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="reg-invite"
                        type="text"
                        required
                        value={regInvite}
                        onChange={(e) => setRegInvite(e.target.value)}
                        placeholder="CT-XXXXXXXX"
                        className="w-full h-9 px-3 text-sm font-mono border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                      />
                    </div>
                  )}

                  {authError && (
                    <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isAuthBusy}
                    className="w-full h-10 rounded-md bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {isAuthBusy ? 'Создание аккаунта...' : 'Зарегистрироваться'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifySignupCode} className="space-y-3">
                  {regInfo && (
                    <div className="p-2.5 rounded bg-[#EEF2FB] border border-[#C4CCDC] text-xs text-[#334155] leading-relaxed">
                      {regInfo}
                    </div>
                  )}
                  <div>
                    <label htmlFor="reg-code" className="block text-xs font-medium text-[#334155] mb-1">
                      Код подтверждения из письма (если есть)
                    </label>
                    <input
                      id="reg-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={regCode}
                      onChange={(e) => setRegCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      placeholder="000000"
                      className="w-full h-10 px-3 text-center font-mono tracking-[0.35em] text-base border border-[#C4CCDC] rounded focus:border-[#102A83] focus:outline-none"
                    />
                  </div>
                  {authError && (
                    <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                      {authError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isAuthBusy}
                    className="w-full h-10 rounded-md bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {isAuthBusy ? 'Проверка...' : 'Подтвердить код'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegPendingConfirm(false);
                      setRegCode('');
                    }}
                    className="w-full text-xs text-[#475569] hover:text-[#102A83] cursor-pointer"
                  >
                    Вернуться к форме регистрации
                  </button>
                </form>
              )}
            </div>
          )}

          <p className="text-[11px] text-[#64748B] text-center leading-relaxed pt-1 border-t border-[#EEF1F6]">
            Обычные посетители могут только просматривать каталог и отправлять заявки.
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
    { key: 'live_search', label: 'Live-поиск', icon: <Globe className="w-4 h-4" /> },
    { key: 'access', label: 'Доступ', icon: <ShieldCheck className="w-4 h-4" /> },
    { key: 'backup', label: 'Импорт / Экспорт', icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top admin bar */}
      <div className="bg-white border border-[#DDE2EC] rounded-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-[#0F172A]">Управление сайтом</h1>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded border bg-emerald-50 text-emerald-800 border-emerald-200 inline-flex items-center gap-1">
              <Cloud className="w-3 h-3" />
              Облако подключено
            </span>
            {syncStatus === 'saving' && (
              <span className="text-[11px] text-[#475569]">Сохранение...</span>
            )}
            {syncStatus === 'saved' && (
              <span className="text-[11px] text-emerald-700 font-medium">Сохранено в облаке</span>
            )}
            {syncStatus === 'error' && (
              <span className="text-[11px] text-red-700 font-medium">
                Ошибка синхронизации: {syncError}
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            {adminEmailDisplay && (
              <span className="font-mono text-[#334155] mr-2">{adminEmailDisplay}</span>
            )}
            Все правки товаров, новостей и реквизитов автоматически синхронизируются для всех
            устройств и посетителей.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSyncingNow}
            onClick={() => void handleManualCloudSync()}
            className="h-9 px-3 rounded border border-[#C4CCDC] bg-white hover:bg-[#F6F7FA] text-xs font-medium text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingNow ? 'animate-spin' : ''}`} />
            Синхронизировать
          </button>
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
        <AdminOrdersTab mode="cloud" csrfToken="" onNotify={notify} />
      )}
      {activeTab === 'products' && (
        <AdminProductsTab mode="cloud" csrfToken="" onNotify={notify} />
      )}
      {activeTab === 'news' && <AdminNewsTab onNotify={notify} />}
      {activeTab === 'vendors' && <AdminVendorsTab onNotify={notify} />}
      {activeTab === 'company' && <AdminCompanyTab onNotify={notify} />}
      {activeTab === 'live_search' && <AdminLiveSearchTab onNotify={notify} />}
      {activeTab === 'access' && <AdminAccessTab onNotify={notify} />}
      {activeTab === 'backup' && <AdminBackupTab onNotify={notify} />}
    </div>
  );
}

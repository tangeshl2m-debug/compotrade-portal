import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface AdminUserRow {
  user_id: string;
  email: string;
  full_name: string;
  is_owner: boolean;
  created_at: string;
}

interface AdminAccessTabProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

function randomInviteCode(): string {
  const bytes = new Uint8Array(4);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `CT-${hex}`;
}

export function AdminAccessTab({ onNotify }: AdminAccessTabProps) {
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [inviteCode, setInviteCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [adminsRes, settingsRes] = await Promise.all([
      supabase
        .from('admin_users')
        .select('user_id, email, full_name, is_owner, created_at')
        .order('created_at', { ascending: true }),
      supabase.from('admin_settings').select('invite_code').eq('id', 'main').maybeSingle(),
    ]);

    if (!adminsRes.error && Array.isArray(adminsRes.data)) {
      setAdmins(adminsRes.data as AdminUserRow[]);
    }
    if (!settingsRes.error && settingsRes.data?.invite_code) {
      setInviteCode(String(settingsRes.data.invite_code));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopy = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      onNotify('Код приглашения скопирован.');
    } catch {
      onNotify('Не удалось скопировать код.', true);
    }
  };

  const handleRotate = async (e: React.FormEvent, overrideCode?: string) => {
    e.preventDefault();
    const candidate = (overrideCode ?? newCode).trim();
    if (candidate.length < 6) {
      onNotify('Код приглашения должен содержать минимум 6 символов.', true);
      return;
    }
    setSaving(true);
    const { data, error } = await supabase.rpc('rotate_invite_code', {
      p_new_code: candidate,
    });
    setSaving(false);

    if (error) {
      onNotify(error.message, true);
      return;
    }
    const result = data as { ok?: boolean; invite_code?: string; message?: string };
    if (!result?.ok) {
      onNotify(result?.message ?? 'Не удалось обновить код.', true);
      return;
    }
    setInviteCode(result.invite_code ?? candidate);
    setNewCode('');
    onNotify('Код приглашения обновлён. Старый код больше не действует.');
  };

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Invite code card */}
      <section className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded bg-[#EEF2FB] text-[#102A83] flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Код приглашения для новых администраторов
            </h3>
            <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
              Передайте этот код сотруднику, чтобы он мог зарегистрироваться по своей почте во
              вкладке «Регистрация» на /admin. После регистрации рекомендуем обновить код.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 p-3 rounded bg-[#F6F7FA] border border-[#DDE2EC]">
          <span className="font-mono text-base font-bold text-[#102A83] tracking-wider flex-1 min-w-[160px]">
            {loading ? 'Загрузка...' : inviteCode || '—'}
          </span>
          <button
            type="button"
            disabled={!inviteCode}
            onClick={() => void handleCopy()}
            className="h-8 px-3 rounded border border-[#102A83] text-[#102A83] hover:bg-[#EEF2FB] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Скопировано' : 'Копировать'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={(e) => void handleRotate(e, randomInviteCode())}
            className="h-8 px-3 rounded bg-[#102A83] hover:bg-[#0B1E61] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Сгенерировать новый
          </button>
        </div>

        <form onSubmit={(e) => void handleRotate(e)} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Или задайте свой код (мин. 6 символов)"
            className="flex-1 h-9 px-3 text-xs font-mono border border-[#C4CCDC] rounded bg-white focus:border-[#102A83] focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-9 px-4 rounded border border-[#C4CCDC] hover:border-[#102A83] text-xs font-medium text-[#0F172A] cursor-pointer whitespace-nowrap"
          >
            Сохранить свой код
          </button>
        </form>
      </section>

      {/* Registered admins list */}
      <section className="bg-white border border-[#DDE2EC] rounded-md overflow-hidden">
        <div className="px-5 py-3 bg-[#F1F4F9] border-b border-[#DDE2EC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <Users className="w-4 h-4 text-[#102A83]" />
            <span>Зарегистрированные администраторы ({admins.length})</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#DDE2EC] text-[#64748B]">
                <th className="py-2 px-4">Имя</th>
                <th className="py-2 px-4">Почта</th>
                <th className="py-2 px-4">Роль</th>
                <th className="py-2 px-4 text-right">Дата</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6]">
              {admins.map((a) => (
                <tr key={a.user_id}>
                  <td className="py-2.5 px-4 font-medium text-[#0F172A]">{a.full_name}</td>
                  <td className="py-2.5 px-4 font-mono text-[#102A83]">{a.email}</td>
                  <td className="py-2.5 px-4">
                    {a.is_owner ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] border border-amber-200 font-medium">
                        <ShieldCheck className="w-3 h-3" />
                        Владелец
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-[#EEF2FB] text-[#102A83] font-medium">
                        Администратор
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right text-[#64748B] tabular-nums">
                    {new Date(a.created_at).toLocaleDateString('ru-RU')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

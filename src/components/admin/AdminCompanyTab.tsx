import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useContent } from '../../context/ContentContext';
import { buildTelHref } from '../../utils/slug';
import { validateInn } from '../../utils/inn';

interface AdminCompanyTabProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminCompanyTab({ onNotify }: AdminCompanyTabProps) {
  const { company, updateCompany } = useContent();
  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(company)) as typeof company);
  const innCheck = validateInn(form.inn);

  const handlePhoneChange = (idx: number, field: 'label' | 'display', value: string) => {
    setForm((prev) => {
      const nextPhones = prev.phones.map((p, i) => {
        if (i !== idx) return p;
        if (field === 'display') {
          return { ...p, display: value, href: buildTelHref(value) };
        }
        return { ...p, label: value };
      });
      return { ...prev, phones: nextPhones };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (innCheck.status === 'invalid' || innCheck.status === 'incomplete') {
      onNotify(innCheck.message ?? 'Проверьте ИНН.', true);
      return;
    }
    updateCompany(form);
    onNotify('Реквизиты и контакты компании обновлены.');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-3xl">
      <section className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#0F172A]">Контакты и адрес</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Юр. название</label>
            <input
              type="text"
              value={form.legalName}
              onChange={(e) => setForm({ ...form, legalName: e.target.value })}
              className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Адрес (кратко)</label>
            <input
              type="text"
              value={form.addressShort}
              onChange={(e) => setForm({ ...form, addressShort: e.target.value })}
              className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Адрес (полный)</label>
            <input
              type="text"
              value={form.addressFull}
              onChange={(e) => setForm({ ...form, addressFull: e.target.value })}
              className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Режим работы</label>
            <input
              type="text"
              value={form.workingHours}
              onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
              className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Выходные дни</label>
            <input
              type="text"
              value={form.workingDaysOff}
              onChange={(e) => setForm({ ...form, workingDaysOff: e.target.value })}
              className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[#EEF1F6]">
          <div className="text-xs font-medium text-[#334155]">Телефоны</div>
          {form.phones.map((p, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={p.label}
                onChange={(e) => handlePhoneChange(idx, 'label', e.target.value)}
                placeholder="Подпись (напр. Отдел продаж)"
                className="h-9 px-3 text-sm border border-[#C4CCDC] rounded"
              />
              <input
                type="text"
                value={p.display}
                onChange={(e) => handlePhoneChange(idx, 'display', e.target.value)}
                placeholder="+7 (343) 371-01-04"
                className="h-9 px-3 text-sm font-mono border border-[#C4CCDC] rounded"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#0F172A]">Юридические реквизиты</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">ИНН</label>
            <input
              type="text"
              value={form.inn}
              onChange={(e) => setForm({ ...form, inn: e.target.value.replace(/\D/g, '') })}
              className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
            />
            {innCheck.message && (
              <p className={`text-[11px] mt-1 ${innCheck.status === 'valid_ul' ? 'text-emerald-700' : 'text-red-700'}`}>
                {innCheck.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">КПП</label>
            <input
              type="text"
              value={form.kpp}
              onChange={(e) => setForm({ ...form, kpp: e.target.value })}
              className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">ОГРН</label>
            <input
              type="text"
              value={form.ogrn}
              onChange={(e) => setForm({ ...form, ogrn: e.target.value })}
              className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">ОКПО</label>
            <input
              type="text"
              value={form.okpo}
              onChange={(e) => setForm({ ...form, okpo: e.target.value })}
              className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
            />
          </div>
        </div>
      </section>

      <section className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#0F172A]">Банковские реквизиты</h3>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={!form.bankUpdateRequired}
              onChange={(e) => setForm({ ...form, bankUpdateRequired: !e.target.checked })}
              className="w-4 h-4 rounded accent-[#102A83]"
            />
            Показывать на странице «О компании»
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#334155] mb-1">Название банка</label>
            <input
              type="text"
              value={form.bankDetails.bankName}
              onChange={(e) =>
                setForm({
                  ...form,
                  bankDetails: { ...form.bankDetails, bankName: e.target.value },
                })
              }
              placeholder="Напр. УРАЛЬСКИЙ БАНК ПАО СБЕРБАНК"
              className="w-full h-9 px-3 border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Расчётный счёт</label>
            <input
              type="text"
              value={form.bankDetails.settlementAccount}
              onChange={(e) =>
                setForm({
                  ...form,
                  bankDetails: { ...form.bankDetails, settlementAccount: e.target.value },
                })
              }
              className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Корр. счёт</label>
            <input
              type="text"
              value={form.bankDetails.correspondentAccount}
              onChange={(e) =>
                setForm({
                  ...form,
                  bankDetails: { ...form.bankDetails, correspondentAccount: e.target.value },
                })
              }
              className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">БИК</label>
            <input
              type="text"
              value={form.bankDetails.bik}
              onChange={(e) =>
                setForm({
                  ...form,
                  bankDetails: { ...form.bankDetails, bik: e.target.value },
                })
              }
              className="w-full h-9 px-3 font-mono border border-[#C4CCDC] rounded"
            />
          </div>
        </div>
      </section>

      <button
        type="submit"
        className="h-10 px-5 rounded-md bg-[#102A83] hover:bg-[#0B1E61] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
      >
        <Save className="w-4 h-4" />
        Применить изменения
      </button>
    </form>
  );
}

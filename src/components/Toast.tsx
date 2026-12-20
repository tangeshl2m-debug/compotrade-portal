import { CheckCircle2 } from 'lucide-react';
import { useRfq } from '../context/RfqContext';

export function Toast() {
  const { toastMessage, isDrawerOpen, openDrawer } = useRfq();
  if (!toastMessage || isDrawerOpen) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0F172A] text-white px-4 py-3 rounded-md shadow-lg border border-[#334155] flex items-center gap-3 text-sm print:hidden"
    >
      <CheckCircle2 className="w-4 h-4 text-[#F59E0B] shrink-0" />
      <span className="flex-1">{toastMessage}</span>
      <button
        type="button"
        onClick={openDrawer}
        className="text-xs font-semibold text-[#F59E0B] hover:underline whitespace-nowrap cursor-pointer"
      >
        Открыть
      </button>
    </div>
  );
}

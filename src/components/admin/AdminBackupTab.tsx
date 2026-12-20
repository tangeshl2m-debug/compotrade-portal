import { useRef } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { useContent } from '../../context/ContentContext';

interface AdminBackupTabProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminBackupTab({ onNotify }: AdminBackupTabProps) {
  const { products, news, vendors, buildSnapshot, importSnapshotJson, resetLocalOverrides } =
    useContent();
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDownloadJson = () => {
    const snapshot = buildSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'content.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Файл content.json скачан.');
  };

  const handleImportFile = async (file: File) => {
    const text = await file.text();
    const result = importSnapshotJson(text);
    onNotify(result.message, !result.ok);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
      <div className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0F172A]">Экспорт резервной копии</h3>
        <p className="text-xs text-[#475569] leading-relaxed">
          Выгружает все текущие товары ({products.length}), новости ({news.length}), производителей
          ({vendors.length}) и реквизиты в единый файл <span className="font-mono">content.json</span>.
          Его можно загрузить на боевой сервер в <span className="font-mono">api/storage/content.json</span>.
        </p>
        <button
          type="button"
          onClick={handleDownloadJson}
          className="h-9 px-4 rounded bg-[#102A83] hover:bg-[#0B1E61] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Скачать content.json
        </button>
      </div>

      <div className="bg-white border border-[#DDE2EC] rounded-md p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[#0F172A]">Импорт из content.json</h3>
        <p className="text-xs text-[#475569] leading-relaxed">
          Восстанавливает каталог, новости и настройки компании из ранее сохранённого снимка.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImportFile(f);
            e.target.value = '';
          }}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="h-9 px-4 rounded border border-[#102A83] text-[#102A83] hover:bg-[#EEF2FB] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          Загрузить JSON
        </button>
      </div>

      <div className="md:col-span-2 bg-white border border-[#DDE2EC] rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">Сброс локальных изменений</h3>
          <p className="text-xs text-[#475569] mt-0.5">
            Возвращает витрину, новости и реквизиты к исходным значениям из сборки.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Сбросить все локальные правки к исходному каталогу?')) {
              resetLocalOverrides();
              onNotify('Локальные изменения сброшены.');
            }
          }}
          className="h-9 px-4 rounded border border-red-300 text-red-700 hover:bg-red-50 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Сбросить к исходным
        </button>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';

export function NotFoundPage() {
  usePageMeta(
    'Страница не найдена (404) — ООО «Компотрейд»',
    'Запрошенная страница не найдена. Перейдите в каталог электронных компонентов или воспользуйтесь поиском.'
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16">
      <div className="bg-white border border-[#DDE2EC] rounded-md p-8 max-w-lg space-y-4">
        <div className="font-mono text-3xl font-bold text-[#102A83]">404</div>
        <h1 className="text-xl font-bold text-[#0F172A]">Страница не найдена</h1>
        <p className="text-sm text-[#475569] leading-relaxed">
          Возможно, ссылка устарела или адрес введён с опечаткой. Перейдите в каталог, к списку
          производителей или на главную страницу.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-2">
          <Link
            to="/"
            className="h-10 px-4 rounded-md bg-[#102A83] text-white text-sm font-medium inline-flex items-center"
          >
            На главную
          </Link>
          <Link
            to="/catalog"
            className="h-10 px-4 rounded-md border border-[#C4CCDC] text-sm font-medium text-[#0F172A] inline-flex items-center hover:bg-[#F6F7FA]"
          >
            Каталог
          </Link>
          <Link
            to="/vendors"
            className="h-10 px-4 rounded-md border border-[#C4CCDC] text-sm font-medium text-[#0F172A] inline-flex items-center hover:bg-[#F6F7FA]"
          >
            Производители
          </Link>
        </div>
      </div>
    </div>
  );
}

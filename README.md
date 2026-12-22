# Портал ООО «Компотрейд» (compotrade.ru)

Новый B2B-портал электронных компонентов и инженерных решений, созданный взамен устаревшего сайта на PHP 7.3 / Bootstrap 4.

## Что реализовано

- **Дизайн и адаптивность:** светлый инженерный B2B-интерфейс в фирменных цветах логотипа (`#102A83` + янтарный акцент `#D97706`), полная адаптация от `375px` до `1440px+` без горизонтального скролла.
- **Умный поиск:** ищет одновременно по артикулу (с нормализацией пробелов и дефисов, например `ARS 408` и `ARS408-21`), производителю (`Continental`, `BRUSA`, `Quectel`), характеристикам и категориям.
- **Каталог и производители:** перенесены реальные категории, очищенный список из **165+ брендов** (удалены артефакты `DLM1,2,3)"`, `АТОЛ`, `Non Franchised Core`, дубликат `APTIV`, ошибочная привязка `Mentor Graphics`) и ключевые позиции с характеристиками и ссылками на PDF-даташиты.
- **Разделение прав (только просмотр и заказы для посетителей):** обычные пользователи **не могут** загружать файлы на сайт или изменять контент — доступны только просмотр каталога, сравнение и текстовый заказ (включая вставку списка артикулов на `/quick-order`). Загрузка фото, PDF, Excel-импорт товаров, редактирование новостей и реквизитов доступны **только администратору** на `/admin`.
- **Корзина запроса КП (RFQ):** сбор нескольких позиций с количеством, сохранение в `localStorage`, экспорт CSV, отметка «Рассмотрю аналоги», живая проверка ИНН ФНС.
- **Соответствие 152-ФЗ и безопасность:** обязательный неотмеченный чекбокс согласия, отдельная страница `/privacy`, антиспам honeypot, проверка времени заполнения, ограничение частоты запросов по IP и поддержка Yandex SmartCaptcha.
- **Облачный бэкенд Supabase (работает с любых устройств на Cloudflare):**
  - Вход в `/admin` по **Email + пароль**, по **одноразовому коду/ссылке на почту** и **регистрация администратора по почте**.
  - Первый зарегистрированный пользователь становится владельцем; следующие администраторы регистрируются только по **коду приглашения**, который можно посмотреть и обновить во вкладке `/admin` → **«Доступ»**.
  - Все заявки на товар сохраняются в таблицу `orders` (вкладка **«Заявки»**), изменения товаров/новостей/брендов/реквизитов — в `site_content`, а фото и PDF (только от администратора) — в Storage bucket `catalog-media`. Доступ защищён Row Level Security (RLS).
- **PHP 8 бэкенд (опционально для собственного хостинга):** отправка уведомлений на email (`info@compotrade.ru`) и в Telegram при размещении на `compotrade.ru`.
- **SEO и редиректы:** уникальные `<title>`, `<meta name="description">`, `favicon.svg`, `sitemap.xml`, `robots.txt`, JSON-LD `Organization`, редиректы `/proizvoditeli → /vendors` и старых числовых URL `/catalog/<id>`.

## Локальный запуск

```bash
npm install
npm run dev
```

Проверка типов и сборка в `dist/`:

```bash
npm run typecheck
npm run build
npm run preview
```

## Развёртывание на Cloudflare Workers (Static Assets)

Проект подготовлен для публикации как статическое SPA на **Cloudflare Workers Static Assets** с помощью официального CLI `cf` (без устаревшего Pages и без Wrangler):

- [cloudflare.config.ts](cloudflare.config.ts) — имя Worker `compotrade-portal`, `compatibilityDate: '2026-12-22'`, `notFoundHandling: 'single-page-application'` (все маршруты, включая `/admin` и `/catalog/...`, отдают `index.html`).
- [public/.assetsignore](public/.assetsignore) — исключает `/api/*` (PHP-файлы) из публикации в Cloudflare.
- [public/_headers](public/_headers) — заголовки безопасности (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) и длительное кэширование `/assets/*`.
- [workers/keepalive/index.js](workers/keepalive/index.js) — отдельный Cloudflare Worker `compotrade-keepalive` с Cron Trigger (`0 9 */3 * *`, раз в 3 дня в 09:00 UTC), который делает лёгкий `GET`-запрос в таблицу `site_content` в Supabase, чтобы бесплатный проект Supabase не уходил в паузу через 7 дней без активности (`npm run deploy:keepalive`).

**Локальный деплой:**

```bash
npx cf auth login
npm run deploy:cf
```

Пробная проверка сборки и конфигурации без отправки в Cloudflare:

```bash
npm run deploy:cf:dry
```

**Автодеплой из GitHub (Cloudflare Workers Builds):**

1. В Cloudflare Dashboard перейдите в **Workers & Pages → Create → Import a repository** и выберите `tangeshl2m-debug/compotrade-portal`.
2. Укажите команды:
   - Build command: `npm run build`
   - Deploy command: `npx cf deploy ./dist`
3. После первой публикации добавьте `<адрес-сайта-на-cloudflare>/admin` в **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, чтобы ссылки подтверждения почты и magic-link вели прямо в админку.

## Развёртывание на сервере (nginx + PHP 8)

1. Соберите проект: `npm run build`.
2. Загрузите содержимое папки `dist/` в `/var/www/compotrade.ru/dist`.
3. Скопируйте `dist/api/config.example.php` в `dist/api/config.php` и укажите:
   - `mail_to` / `mail_from` (для отправки заявок на почту);
   - при необходимости `telegram_bot_token` и `telegram_chat_id`;
   - при необходимости `smartcaptcha_server_key`.
4. Настройте nginx по примеру [deploy/nginx.conf.example](deploy/nginx.conf.example) и выпустите бесплатный SSL-сертификат Let's Encrypt (`certbot --nginx -d compotrade.ru -d www.compotrade.ru`).
5. **Настройка админ-панели (`/admin`):**
   - Сгенерируйте хеш пароля на сервере:
     ```bash
     php -r "echo password_hash('НАДЁЖНЫЙ_ПАРОЛЬ', PASSWORD_DEFAULT) . PHP_EOL;"
     ```
   - Впишите в `dist/api/config.php`:
     - `admin_email` — почта администратора (используется для входа по почте+паролю и для получения одноразового 6-значного кода);
     - `admin_password_hash` — сгенерированный хеш пароля;
     - `admin_invite_code` — секретный код приглашения для регистрации дополнительных администраторов по почте (с подтверждением 6-значным кодом из письма).
   - Создайте папки с правами записи для веб-сервера:
     ```bash
     mkdir -p /var/www/compotrade.ru/dist/api/storage /var/www/compotrade.ru/dist/uploads
     chown -R www-data:www-data /var/www/compotrade.ru/dist/api/storage /var/www/compotrade.ru/dist/uploads
     ```
   - После входа в `https://www.compotrade.ru/admin` администратор видит отдельную вкладку **«Заявки»** (все входящие запросы КП и обращения из `api/storage/orders.json`, смена статусов, заметки менеджера, экспорт CSV), а также может добавлять/править товары, новости, бренды, банковские реквизиты, загружать фото/PDF и импортировать прайс-листы Excel/CSV. Контент атомарно сохраняется в `api/storage/content.json` с резервной копией `content.backup.json`.
6. Обновите банковские реквизиты через `/admin` (вкладка «Компания») или в [src/data/company.ts](src/data/company.ts) (переключите `bankUpdateRequired: false`).

## Где редактировать данные

- Реквизиты, телефоны, адрес, карта: `src/data/company.ts`
- Категории и подкатегории: `src/data/categories.ts`
- Производители: `src/data/vendors.ts`
- Позиции витрины и ссылки на PDF: `src/data/products.ts`
- Новости: `src/data/news.ts`

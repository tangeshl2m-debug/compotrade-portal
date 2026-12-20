<?php
declare(strict_types=1);

/**
 * Скопируйте этот файл в config.php и заполните актуальные параметры.
 * Никогда не публикуйте config.php в открытом репозитории!
 */
return [
    // Получатель заявок (email отдела продаж)
    'mail_to' => 'info@compotrade.ru',
    // Отправитель (желательно на вашем домене для прохождения SPF/DKIM)
    'mail_from' => 'noreply@compotrade.ru',
    'mail_from_name' => 'Портал Compotrade.ru',

    // Опциональное уведомление в Telegram (оставьте пустым, если не нужно)
    'telegram_bot_token' => '',
    'telegram_chat_id' => '',

    // Опциональная защита Yandex SmartCaptcha (серверный ключ)
    'smartcaptcha_server_key' => '',

    // Доступ администратора для /admin (вход по Email+Пароль ИЛИ по одноразовому коду на Email)
    'admin_email' => 'info@compotrade.ru',
    // Сгенерируйте хеш пароля на сервере:
    // php -r "echo password_hash('ВАШ_НАДЁЖНЫЙ_ПАРОЛЬ', PASSWORD_DEFAULT) . PHP_EOL;"
    'admin_password_hash' => '',
    // Код приглашения для регистрации новых администраторов по почте на сервере
    // (обязательно задайте секретную строку перед публикацией!)
    'admin_invite_code' => '',
    'otp_ttl_seconds' => 600, // срок действия одноразового кода (10 минут)

    // Директории хранения данных и загружаемых АДМИНИСТРАТОРОМ файлов
    'storage_dir' => __DIR__ . '/storage',
    'uploads_dir' => dirname(__DIR__) . '/uploads',
    'max_upload_image_bytes' => 5 * 1024 * 1024, // 5 МБ
    'max_upload_pdf_bytes' => 15 * 1024 * 1024,  // 15 МБ

    // Ограничения безопасности публичных текстовых форм (загрузки файлов отключены)
    'rate_limit_max_requests' => 8,       // заявок
    'rate_limit_window_seconds' => 600,   // за 10 минут с одного IP
    'min_submit_elapsed_ms' => 1500,      // защита от мгновенных ботов

    // Разрешённые домены (для CORS)
    'allowed_origins' => [
        'https://www.compotrade.ru',
        'https://compotrade.ru',
    ],
];

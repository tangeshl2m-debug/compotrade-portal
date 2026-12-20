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

    // Ограничения безопасности
    'max_file_bytes' => 10 * 1024 * 1024, // 10 МБ
    'allowed_extensions' => ['xlsx', 'xls', 'csv', 'pdf', 'txt'],
    'rate_limit_max_requests' => 8,       // заявок
    'rate_limit_window_seconds' => 600,   // за 10 минут с одного IP
    'min_submit_elapsed_ms' => 1500,      // защита от мгновенных ботов

    // Разрешённые домены (для CORS)
    'allowed_origins' => [
        'https://www.compotrade.ru',
        'https://compotrade.ru',
    ],
];

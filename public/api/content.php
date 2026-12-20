<?php
declare(strict_types=1);

/**
 * Публичная отдача сохранённого контента сайта (товары, новости, бренды, реквизиты).
 * Если content.json ещё не создан через /admin — возвращает 404, и фронтенд
 * автоматически использует встроенные данные сборки.
 */

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-cache, must-revalidate');

$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath)
    ? require $configPath
    : require __DIR__ . '/config.example.php';

$storageDir = (string)($config['storage_dir'] ?? (__DIR__ . '/storage'));
$contentFile = rtrim($storageDir, '/\\') . '/content.json';

if (!is_file($contentFile)) {
    http_response_code(404);
    echo json_encode(['ok' => false, 'message' => 'content.json не инициализирован'], JSON_UNESCAPED_UNICODE);
    exit;
}

readfile($contentFile);

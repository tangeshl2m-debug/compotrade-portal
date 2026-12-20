<?php
declare(strict_types=1);

/**
 * API панели администратора (/admin) для PHP 8.1+.
 * Действия:
 *   GET  ?action=me      — проверка авторизации и CSRF-токен
 *   POST ?action=login   — вход по паролю (bcrypt/argon2 password_verify)
 *   POST ?action=logout  — выход
 *   POST ?action=save    — атомарное сохранение content.json с резервной копией
 *   POST ?action=upload  — загрузка фото (jpg/png/webp) или PDF-даташита
 */

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath)
    ? require $configPath
    : require __DIR__ . '/config.example.php';

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

session_set_cookie_params([
    'lifetime' => 86400,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();

function jsonOut(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function requireAuthAndCsrf(): void
{
    if (empty($_SESSION['ct_admin_auth'])) {
        jsonOut(401, ['ok' => false, 'message' => 'Требуется авторизация.']);
    }
    $headerToken = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $sessionToken = (string)($_SESSION['ct_csrf'] ?? '');
    if ($sessionToken === '' || !hash_equals($sessionToken, $headerToken)) {
        jsonOut(403, ['ok' => false, 'message' => 'Некорректный CSRF-токен. Перезагрузите страницу.']);
    }
}

$action = (string)($_GET['action'] ?? 'me');
$passwordHash = (string)($config['admin_password_hash'] ?? '');
$storageDir = rtrim((string)($config['storage_dir'] ?? (__DIR__ . '/storage')), '/\\');
$uploadsDir = rtrim((string)($config['uploads_dir'] ?? (dirname(__DIR__) . '/uploads')), '/\\');

if ($action === 'me') {
    $authenticated = !empty($_SESSION['ct_admin_auth']);
    jsonOut(200, [
        'ok' => true,
        'configured' => $passwordHash !== '',
        'authenticated' => $authenticated,
        'csrfToken' => $authenticated ? (string)($_SESSION['ct_csrf'] ?? '') : '',
    ]);
}

if ($action === 'login') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    if ($passwordHash === '') {
        jsonOut(503, [
            'ok' => false,
            'message' => 'Пароль администратора не задан в api/config.php (admin_password_hash).',
        ]);
    }

    // Brute-force protection per IP: max 5 attempts per 15 min
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $rlFile = sys_get_temp_dir() . '/ct_admin_rl_' . hash('sha256', $ip) . '.json';
    $now = time();
    $attempts = [];
    if (is_file($rlFile)) {
        $raw = @file_get_contents($rlFile);
        $dec = $raw !== false ? json_decode($raw, true) : null;
        if (is_array($dec)) {
            $attempts = array_values(array_filter(
                $dec,
                static fn($t): bool => is_int($t) && ($now - $t) < 900
            ));
        }
    }
    if (count($attempts) >= 5) {
        jsonOut(429, ['ok' => false, 'message' => 'Слишком много попыток входа. Повторите через 15 минут.']);
    }

    $body = json_decode((string)file_get_contents('php://input'), true);
    $password = is_array($body) ? (string)($body['password'] ?? '') : '';

    if (!password_verify($password, $passwordHash)) {
        $attempts[] = $now;
        @file_put_contents($rlFile, json_encode($attempts), LOCK_EX);
        jsonOut(401, ['ok' => false, 'message' => 'Неверный пароль.']);
    }

    @unlink($rlFile);
    session_regenerate_id(true);
    $_SESSION['ct_admin_auth'] = true;
    $_SESSION['ct_csrf'] = bin2hex(random_bytes(32));

    jsonOut(200, [
        'ok' => true,
        'csrfToken' => $_SESSION['ct_csrf'],
    ]);
}

if ($action === 'logout') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 3600, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    jsonOut(200, ['ok' => true]);
}

if ($action === 'save') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    requireAuthAndCsrf();

    $raw = (string)file_get_contents('php://input');
    if (strlen($raw) > 8 * 1024 * 1024) {
        jsonOut(413, ['ok' => false, 'message' => 'Превышен допустимый размер данных (8 МБ).']);
    }

    $decoded = json_decode($raw, true);
    if (!is_array($decoded) || !isset($decoded['products'], $decoded['news'], $decoded['vendors'], $decoded['company'])) {
        jsonOut(400, ['ok' => false, 'message' => 'Некорректная структура content.json.']);
    }

    if (!is_dir($storageDir) && !@mkdir($storageDir, 0750, true)) {
        jsonOut(500, ['ok' => false, 'message' => 'Не удалось создать директорию storage.']);
    }

    $decoded['updatedAt'] = gmdate('c');
    $encoded = json_encode($decoded, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if ($encoded === false) {
        jsonOut(500, ['ok' => false, 'message' => 'Ошибка сериализации JSON.']);
    }

    $contentFile = $storageDir . '/content.json';
    if (is_file($contentFile)) {
        @copy($contentFile, $storageDir . '/content.backup.json');
    }

    $tmpFile = $storageDir . '/content.json.tmp.' . bin2hex(random_bytes(4));
    if (@file_put_contents($tmpFile, $encoded, LOCK_EX) === false) {
        jsonOut(500, ['ok' => false, 'message' => 'Нет прав на запись в api/storage/.']);
    }
    if (!@rename($tmpFile, $contentFile)) {
        @unlink($tmpFile);
        jsonOut(500, ['ok' => false, 'message' => 'Не удалось атомарно обновить content.json.']);
    }

    jsonOut(200, ['ok' => true, 'updatedAt' => $decoded['updatedAt']]);
}

if ($action === 'upload') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    requireAuthAndCsrf();

    if (!isset($_FILES['file']) || !is_array($_FILES['file']) || ($_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonOut(400, ['ok' => false, 'message' => 'Файл не передан или повреждён при загрузке.']);
    }

    $origName = basename((string)($_FILES['file']['name'] ?? ''));
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    $allowedImages = ['jpg', 'jpeg', 'png', 'webp'];
    $allowedDocs = ['pdf'];
    $isImage = in_array($ext, $allowedImages, true);
    $isPdf = in_array($ext, $allowedDocs, true);

    if (!$isImage && !$isPdf) {
        jsonOut(400, ['ok' => false, 'message' => 'Разрешены только jpg, jpeg, png, webp и pdf.']);
    }

    $size = (int)($_FILES['file']['size'] ?? 0);
    $maxBytes = $isPdf
        ? (int)($config['max_upload_pdf_bytes'] ?? 15 * 1024 * 1024)
        : (int)($config['max_upload_image_bytes'] ?? 5 * 1024 * 1024);

    if ($size <= 0 || $size > $maxBytes) {
        jsonOut(400, ['ok' => false, 'message' => 'Размер файла превышает допустимый лимит.']);
    }

    $tmpPath = (string)($_FILES['file']['tmp_name'] ?? '');
    if (!is_uploaded_file($tmpPath)) {
        jsonOut(400, ['ok' => false, 'message' => 'Некорректная загрузка файла.']);
    }

    // Verify MIME type with finfo
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string)$finfo->file($tmpPath);
    $validMimes = $isPdf
        ? ['application/pdf']
        : ['image/jpeg', 'image/png', 'image/webp'];
    if (!in_array($mime, $validMimes, true)) {
        jsonOut(400, ['ok' => false, 'message' => 'Содержимое файла не соответствует расширению.']);
    }

    $subDir = $isPdf ? 'docs' : 'images';
    $targetDir = $uploadsDir . '/' . $subDir;
    if (!is_dir($targetDir) && !@mkdir($targetDir, 0755, true)) {
        jsonOut(500, ['ok' => false, 'message' => 'Не удалось создать директорию uploads/' . $subDir]);
    }

    $safeFilename = date('Ymd') . '-' . bin2hex(random_bytes(6)) . '.' . $ext;
    $targetPath = $targetDir . '/' . $safeFilename;

    if (!@move_uploaded_file($tmpPath, $targetPath)) {
        jsonOut(500, ['ok' => false, 'message' => 'Нет прав на запись в uploads/' . $subDir]);
    }
    @chmod($targetPath, 0644);

    jsonOut(200, [
        'ok' => true,
        'url' => '/uploads/' . $subDir . '/' . $safeFilename,
    ]);
}

jsonOut(400, ['ok' => false, 'message' => 'Неизвестное действие.']);

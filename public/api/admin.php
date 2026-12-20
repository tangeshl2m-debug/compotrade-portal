<?php
declare(strict_types=1);

/**
 * API панели администратора (/admin) для PHP 8.1+.
 * Авторизация: Email + пароль ИЛИ одноразовый 6-значный код на почту администратора.
 * Действия:
 *   GET  ?action=me            — проверка авторизации и CSRF-токен
 *   POST ?action=login         — вход по email и паролю (password_verify)
 *   POST ?action=request_code  — отправка одноразового 6-значного кода на admin_email
 *   POST ?action=verify_code   — проверка одноразового кода и вход
 *   POST ?action=logout        — выход
 *   POST ?action=save          — атомарное сохранение content.json с резервной копией
 *   POST ?action=upload        — загрузка фото (jpg/png/webp) или PDF-даташита (только админ)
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
        jsonOut(401, ['ok' => false, 'message' => 'Требуется авторизация администратора.']);
    }
    $headerToken = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $sessionToken = (string)($_SESSION['ct_csrf'] ?? '');
    if ($sessionToken === '' || !hash_equals($sessionToken, $headerToken)) {
        jsonOut(403, ['ok' => false, 'message' => 'Некорректный CSRF-токен. Перезагрузите страницу.']);
    }
}

function checkRateLimit(string $bucket, int $maxAttempts, int $windowSec): array
{
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $rlFile = sys_get_temp_dir() . '/ct_admin_' . $bucket . '_' . hash('sha256', $ip) . '.json';
    $now = time();
    $attempts = [];
    if (is_file($rlFile)) {
        $raw = @file_get_contents($rlFile);
        $dec = $raw !== false ? json_decode($raw, true) : null;
        if (is_array($dec)) {
            $attempts = array_values(array_filter(
                $dec,
                static fn($t): bool => is_int($t) && ($now - $t) < $windowSec
            ));
        }
    }
    if (count($attempts) >= $maxAttempts) {
        jsonOut(429, ['ok' => false, 'message' => 'Слишком много попыток. Повторите позже.']);
    }
    return [$rlFile, $attempts, $now];
}

function establishSession(string $email): never
{
    session_regenerate_id(true);
    $_SESSION['ct_admin_auth'] = true;
    $_SESSION['ct_admin_email'] = $email;
    $_SESSION['ct_csrf'] = bin2hex(random_bytes(32));
    jsonOut(200, [
        'ok' => true,
        'email' => $email,
        'csrfToken' => $_SESSION['ct_csrf'],
    ]);
}

$action = (string)($_GET['action'] ?? 'me');
$adminEmail = strtolower(trim((string)($config['admin_email'] ?? '')));
$passwordHash = (string)($config['admin_password_hash'] ?? '');
$otpTtl = max(120, (int)($config['otp_ttl_seconds'] ?? 600));
$storageDir = rtrim((string)($config['storage_dir'] ?? (__DIR__ . '/storage')), '/\\');
$uploadsDir = rtrim((string)($config['uploads_dir'] ?? (dirname(__DIR__) . '/uploads')), '/\\');
$otpFile = $storageDir . '/.otp_state.json';

if ($action === 'me') {
    $authenticated = !empty($_SESSION['ct_admin_auth']);
    jsonOut(200, [
        'ok' => true,
        'configured' => $passwordHash !== '' || $adminEmail !== '',
        'passwordEnabled' => $passwordHash !== '',
        'otpEnabled' => $adminEmail !== '',
        'authenticated' => $authenticated,
        'email' => $authenticated ? (string)($_SESSION['ct_admin_email'] ?? '') : '',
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
            'message' => 'Вход по паролю не настроен в api/config.php (admin_password_hash).',
        ]);
    }

    [$rlFile, $attempts, $now] = checkRateLimit('login', 5, 900);
    $body = json_decode((string)file_get_contents('php://input'), true);
    $email = is_array($body) ? strtolower(trim((string)($body['email'] ?? ''))) : '';
    $password = is_array($body) ? (string)($body['password'] ?? '') : '';

    $emailMatches = $adminEmail === '' || ($email !== '' && hash_equals($adminEmail, $email));
    if (!$emailMatches || !password_verify($password, $passwordHash)) {
        $attempts[] = $now;
        @file_put_contents($rlFile, json_encode($attempts), LOCK_EX);
        jsonOut(401, ['ok' => false, 'message' => 'Неверная почта или пароль.']);
    }

    @unlink($rlFile);
    establishSession($adminEmail !== '' ? $adminEmail : $email);
}

if ($action === 'request_code') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    if ($adminEmail === '') {
        jsonOut(503, [
            'ok' => false,
            'message' => 'Почта администратора не настроена в api/config.php (admin_email).',
        ]);
    }

    [$rlFile, $attempts, $now] = checkRateLimit('otp_req', 3, 900);
    $body = json_decode((string)file_get_contents('php://input'), true);
    $email = is_array($body) ? strtolower(trim((string)($body['email'] ?? ''))) : '';

    $attempts[] = $now;
    @file_put_contents($rlFile, json_encode($attempts), LOCK_EX);

    // Do not leak whether a different email is registered; only send if it matches admin_email
    if ($email !== '' && hash_equals($adminEmail, $email)) {
        if (!is_dir($storageDir) && !@mkdir($storageDir, 0750, true)) {
            jsonOut(500, ['ok' => false, 'message' => 'Не удалось создать директорию storage.']);
        }
        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $state = [
            'email' => $adminEmail,
            'hash' => password_hash($code, PASSWORD_DEFAULT),
            'expires' => $now + $otpTtl,
            'attempts' => 0,
        ];
        @file_put_contents($otpFile, json_encode($state), LOCK_EX);

        $mailFrom = str_replace(["\r", "\n", "\0"], '', (string)($config['mail_from'] ?? 'noreply@compotrade.ru'));
        $mailFromName = '=?UTF-8?B?' . base64_encode((string)($config['mail_from_name'] ?? 'Портал Compotrade.ru')) . '?=';
        $subject = '=?UTF-8?B?' . base64_encode('Код входа в админ-панель compotrade.ru') . '?=';
        $text = "Одноразовый код входа в панель администратора compotrade.ru:\r\n\r\n"
            . "{$code}\r\n\r\n"
            . 'Код действителен ' . (int)round($otpTtl / 60) . " минут.\r\n"
            . "Если вы не запрашивали вход, проигнорируйте это письмо.";
        $headers = implode("\r\n", [
            'MIME-Version: 1.0',
            "From: {$mailFromName} <{$mailFrom}>",
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        ]);
        @mail($adminEmail, $subject, chunk_split(base64_encode($text)), $headers);
    }

    jsonOut(200, [
        'ok' => true,
        'message' => 'Если адрес совпадает с почтой администратора, на него отправлен 6-значный код.',
    ]);
}

if ($action === 'verify_code') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    checkRateLimit('otp_ver', 10, 900);

    $body = json_decode((string)file_get_contents('php://input'), true);
    $email = is_array($body) ? strtolower(trim((string)($body['email'] ?? ''))) : '';
    $code = is_array($body) ? preg_replace('/\D+/', '', (string)($body['code'] ?? '')) ?? '' : '';

    if ($code === '' || !is_file($otpFile)) {
        jsonOut(401, ['ok' => false, 'message' => 'Код не запрошен или уже использован.']);
    }
    $raw = @file_get_contents($otpFile);
    $state = $raw !== false ? json_decode($raw, true) : null;
    if (!is_array($state) || time() > (int)($state['expires'] ?? 0)) {
        @unlink($otpFile);
        jsonOut(401, ['ok' => false, 'message' => 'Срок действия кода истёк. Запросите новый код.']);
    }
    if ((int)($state['attempts'] ?? 0) >= 5) {
        @unlink($otpFile);
        jsonOut(429, ['ok' => false, 'message' => 'Превышено число попыток. Запросите новый код.']);
    }

    $storedEmail = (string)($state['email'] ?? '');
    if ($email === '' || !hash_equals($storedEmail, $email) || !password_verify($code, (string)($state['hash'] ?? ''))) {
        $state['attempts'] = (int)($state['attempts'] ?? 0) + 1;
        @file_put_contents($otpFile, json_encode($state), LOCK_EX);
        jsonOut(401, ['ok' => false, 'message' => 'Неверный код подтверждения.']);
    }

    @unlink($otpFile);
    establishSession($storedEmail);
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

<?php
declare(strict_types=1);

/**
 * API панели администратора (/admin) для PHP 8.1+.
 * Поддерживает:
 *   GET  ?action=me                — проверка авторизации и CSRF-токен
 *   POST ?action=login             — вход по email и паролю (из config.php или storage/admins.json)
 *   POST ?action=request_code      — отправка одноразового 6-значного кода на почту администратора
 *   POST ?action=verify_code       — проверка одноразового кода и вход
 *   POST ?action=register_request  — регистрация нового администратора по почте (+ код подтверждения)
 *   POST ?action=register_verify   — подтверждение email и сохранение в storage/admins.json
 *   POST ?action=logout            — выход
 *   GET  ?action=orders            — получение всех заявок из storage/orders.json
 *   POST ?action=order_update      — изменение статуса / заметки менеджера
 *   POST ?action=order_delete      — удаление заявки
 *   POST ?action=save              — атомарное сохранение content.json с резервной копией
 *   POST ?action=upload            — загрузка фото (jpg/png/webp) или PDF-даташита (только админ)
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

function requireAuthOnly(): void
{
    if (empty($_SESSION['ct_admin_auth'])) {
        jsonOut(401, ['ok' => false, 'message' => 'Требуется авторизация администратора.']);
    }
}

function requireAuthAndCsrf(): void
{
    requireAuthOnly();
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

function readJsonArray(string $path): array
{
    if (!is_file($path)) {
        return [];
    }
    $raw = @file_get_contents($path);
    $dec = $raw !== false ? json_decode($raw, true) : null;
    return is_array($dec) ? $dec : [];
}

function writeJsonAtomic(string $path, array $data): bool
{
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0750, true)) {
        return false;
    }
    $encoded = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if ($encoded === false) {
        return false;
    }
    $tmp = $path . '.tmp.' . bin2hex(random_bytes(4));
    if (@file_put_contents($tmp, $encoded, LOCK_EX) === false) {
        return false;
    }
    if (!@rename($tmp, $path)) {
        @unlink($tmp);
        return false;
    }
    return true;
}

function sendUtf8Mail(string $to, string $subject, string $body, array $config): bool
{
    $mailFrom = str_replace(["\r", "\n", "\0"], '', (string)($config['mail_from'] ?? 'noreply@compotrade.ru'));
    $mailFromName = '=?UTF-8?B?' . base64_encode((string)($config['mail_from_name'] ?? 'Портал Compotrade.ru')) . '?=';
    $encSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $headers = implode("\r\n", [
        'MIME-Version: 1.0',
        "From: {$mailFromName} <{$mailFrom}>",
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
    ]);
    return @mail($to, $encSubject, chunk_split(base64_encode($body)), $headers);
}

function findAdminByEmail(string $email, string $configEmail, string $configHash, array $admins): ?array
{
    if ($email === '') {
        return null;
    }
    foreach ($admins as $adm) {
        if (!is_array($adm)) {
            continue;
        }
        $aEmail = strtolower(trim((string)($adm['email'] ?? '')));
        if ($aEmail !== '' && hash_equals($aEmail, $email)) {
            return $adm;
        }
    }
    if ($configEmail !== '' && hash_equals($configEmail, $email)) {
        return [
            'email' => $configEmail,
            'name' => 'Администратор',
            'password_hash' => $configHash,
        ];
    }
    return null;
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
$inviteCodeCfg = trim((string)($config['admin_invite_code'] ?? ''));
$otpTtl = max(120, (int)($config['otp_ttl_seconds'] ?? 600));
$storageDir = rtrim((string)($config['storage_dir'] ?? (__DIR__ . '/storage')), '/\\');
$uploadsDir = rtrim((string)($config['uploads_dir'] ?? (dirname(__DIR__) . '/uploads')), '/\\');
$otpFile = $storageDir . '/.otp_state.json';
$pendingRegFile = $storageDir . '/.pending_reg.json';
$adminsFile = $storageDir . '/admins.json';
$ordersFile = $storageDir . '/orders.json';

if ($action === 'me') {
    $authenticated = !empty($_SESSION['ct_admin_auth']);
    jsonOut(200, [
        'ok' => true,
        'configured' => $passwordHash !== '' || $adminEmail !== '' || is_file($adminsFile),
        'authenticated' => $authenticated,
        'email' => $authenticated ? (string)($_SESSION['ct_admin_email'] ?? '') : '',
        'csrfToken' => $authenticated ? (string)($_SESSION['ct_csrf'] ?? '') : '',
    ]);
}

if ($action === 'login') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    [$rlFile, $attempts, $now] = checkRateLimit('login', 5, 900);
    $body = json_decode((string)file_get_contents('php://input'), true);
    $email = is_array($body) ? strtolower(trim((string)($body['email'] ?? ''))) : '';
    $password = is_array($body) ? (string)($body['password'] ?? '') : '';

    $admins = readJsonArray($adminsFile);
    $account = findAdminByEmail($email, $adminEmail, $passwordHash, $admins);
    $hashToCheck = is_array($account) ? (string)($account['password_hash'] ?? '') : '';

    if ($account === null || $hashToCheck === '' || !password_verify($password, $hashToCheck)) {
        $attempts[] = $now;
        @file_put_contents($rlFile, json_encode($attempts), LOCK_EX);
        jsonOut(401, ['ok' => false, 'message' => 'Неверная почта или пароль.']);
    }

    @unlink($rlFile);
    establishSession((string)$account['email']);
}

if ($action === 'register_request') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    [$rlFile, $attempts, $now] = checkRateLimit('reg_req', 3, 900);
    $body = json_decode((string)file_get_contents('php://input'), true);
    $name = is_array($body) ? trim((string)($body['name'] ?? '')) : '';
    $email = is_array($body) ? strtolower(trim((string)($body['email'] ?? ''))) : '';
    $password = is_array($body) ? (string)($body['password'] ?? '') : '';
    $invite = is_array($body) ? trim((string)($body['invite_code'] ?? '')) : '';

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonOut(400, ['ok' => false, 'message' => 'Укажите имя и корректный адрес электронной почты.']);
    }
    if (mb_strlen($password, 'UTF-8') < 8) {
        jsonOut(400, ['ok' => false, 'message' => 'Пароль должен быть не короче 8 символов.']);
    }

    $admins = readJsonArray($adminsFile);
    $isInitialOwner = empty($admins) && $adminEmail !== '' && hash_equals($adminEmail, $email);
    $hasValidInvite = $inviteCodeCfg !== '' && $invite !== '' && hash_equals($inviteCodeCfg, $invite);
    if (!$isInitialOwner && !$hasValidInvite) {
        jsonOut(403, [
            'ok' => false,
            'message' => 'Регистрация администраторов ограничена: укажите действующий код приглашения (admin_invite_code в api/config.php).',
        ]);
    }

    if (findAdminByEmail($email, $adminEmail, $passwordHash, $admins) !== null && !$isInitialOwner) {
        jsonOut(409, ['ok' => false, 'message' => 'Администратор с такой почтой уже зарегистрирован.']);
    }

    $attempts[] = $now;
    @file_put_contents($rlFile, json_encode($attempts), LOCK_EX);

    $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $pending = [
        'name' => mb_substr($name, 0, 120, 'UTF-8'),
        'email' => $email,
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'code_hash' => password_hash($code, PASSWORD_DEFAULT),
        'expires' => $now + $otpTtl,
        'attempts' => 0,
    ];
    if (!writeJsonAtomic($pendingRegFile, $pending)) {
        jsonOut(500, ['ok' => false, 'message' => 'Нет прав на запись в api/storage/.']);
    }

    $text = "Код подтверждения регистрации администратора compotrade.ru:\r\n\r\n"
        . "{$code}\r\n\r\n"
        . 'Код действителен ' . (int)round($otpTtl / 60) . " минут.";
    sendUtf8Mail($email, 'Подтверждение регистрации администратора compotrade.ru', $text, $config);

    jsonOut(200, [
        'ok' => true,
        'message' => "На адрес {$email} отправлен 6-значный код подтверждения.",
    ]);
}

if ($action === 'register_verify') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    checkRateLimit('reg_ver', 10, 900);
    $body = json_decode((string)file_get_contents('php://input'), true);
    $email = is_array($body) ? strtolower(trim((string)($body['email'] ?? ''))) : '';
    $code = is_array($body) ? preg_replace('/\D+/', '', (string)($body['code'] ?? '')) ?? '' : '';

    $pending = readJsonArray($pendingRegFile);
    if (empty($pending) || time() > (int)($pending['expires'] ?? 0)) {
        @unlink($pendingRegFile);
        jsonOut(401, ['ok' => false, 'message' => 'Запрос на регистрацию истёк. Начните заново.']);
    }
    if ((int)($pending['attempts'] ?? 0) >= 5) {
        @unlink($pendingRegFile);
        jsonOut(429, ['ok' => false, 'message' => 'Превышено число попыток. Запросите новый код.']);
    }
    if (
        $email === '' ||
        !hash_equals((string)($pending['email'] ?? ''), $email) ||
        !password_verify($code, (string)($pending['code_hash'] ?? ''))
    ) {
        $pending['attempts'] = (int)($pending['attempts'] ?? 0) + 1;
        writeJsonAtomic($pendingRegFile, $pending);
        jsonOut(401, ['ok' => false, 'message' => 'Неверный код подтверждения.']);
    }

    $admins = readJsonArray($adminsFile);
    $admins[] = [
        'id' => 'adm-' . bin2hex(random_bytes(4)),
        'name' => (string)$pending['name'],
        'email' => (string)$pending['email'],
        'password_hash' => (string)$pending['password_hash'],
        'createdAt' => gmdate('c'),
    ];
    if (!writeJsonAtomic($adminsFile, $admins)) {
        jsonOut(500, ['ok' => false, 'message' => 'Не удалось сохранить аккаунт администратора.']);
    }
    @unlink($pendingRegFile);
    establishSession((string)$pending['email']);
}

if ($action === 'request_code') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    [$rlFile, $attempts, $now] = checkRateLimit('otp_req', 3, 900);
    $body = json_decode((string)file_get_contents('php://input'), true);
    $email = is_array($body) ? strtolower(trim((string)($body['email'] ?? ''))) : '';

    $attempts[] = $now;
    @file_put_contents($rlFile, json_encode($attempts), LOCK_EX);

    $admins = readJsonArray($adminsFile);
    $account = findAdminByEmail($email, $adminEmail, $passwordHash, $admins);
    if ($account !== null) {
        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $state = [
            'email' => (string)$account['email'],
            'hash' => password_hash($code, PASSWORD_DEFAULT),
            'expires' => $now + $otpTtl,
            'attempts' => 0,
        ];
        writeJsonAtomic($otpFile, $state);
        $text = "Одноразовый код входа в панель администратора compotrade.ru:\r\n\r\n"
            . "{$code}\r\n\r\n"
            . 'Код действителен ' . (int)round($otpTtl / 60) . " минут.";
        sendUtf8Mail((string)$account['email'], 'Код входа в админ-панель compotrade.ru', $text, $config);
    }

    jsonOut(200, [
        'ok' => true,
        'message' => 'Если адрес зарегистрирован, на него отправлен 6-значный код.',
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

    $state = readJsonArray($otpFile);
    if (empty($state) || time() > (int)($state['expires'] ?? 0)) {
        @unlink($otpFile);
        jsonOut(401, ['ok' => false, 'message' => 'Код не запрошен или срок его действия истёк.']);
    }
    if ((int)($state['attempts'] ?? 0) >= 5) {
        @unlink($otpFile);
        jsonOut(429, ['ok' => false, 'message' => 'Превышено число попыток. Запросите новый код.']);
    }

    $storedEmail = (string)($state['email'] ?? '');
    if ($email === '' || !hash_equals($storedEmail, $email) || !password_verify($code, (string)($state['hash'] ?? ''))) {
        $state['attempts'] = (int)($state['attempts'] ?? 0) + 1;
        writeJsonAtomic($otpFile, $state);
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

// === Orders Management (admin only) ===
if ($action === 'orders') {
    requireAuthOnly();
    $orders = readJsonArray($ordersFile);
    jsonOut(200, ['ok' => true, 'orders' => $orders]);
}

if ($action === 'order_update') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    requireAuthAndCsrf();
    $body = json_decode((string)file_get_contents('php://input'), true);
    $id = is_array($body) ? trim((string)($body['id'] ?? '')) : '';
    if ($id === '') {
        jsonOut(400, ['ok' => false, 'message' => 'Не указан ID заявки.']);
    }
    $allowedStatuses = ['new', 'in_progress', 'quoted', 'completed', 'cancelled'];
    $orders = readJsonArray($ordersFile);
    $found = false;
    foreach ($orders as &$order) {
        if (!is_array($order) || (string)($order['id'] ?? '') !== $id) {
            continue;
        }
        if (isset($body['status']) && in_array((string)$body['status'], $allowedStatuses, true)) {
            $order['status'] = (string)$body['status'];
        }
        if (array_key_exists('managerNote', $body)) {
            $order['managerNote'] = mb_substr(trim((string)$body['managerNote']), 0, 2000, 'UTF-8');
        }
        $found = true;
        break;
    }
    unset($order);
    if (!$found) {
        jsonOut(404, ['ok' => false, 'message' => 'Заявка не найдена.']);
    }
    if (!writeJsonAtomic($ordersFile, $orders)) {
        jsonOut(500, ['ok' => false, 'message' => 'Не удалось сохранить изменения заявки.']);
    }
    jsonOut(200, ['ok' => true]);
}

if ($action === 'order_delete') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonOut(405, ['ok' => false, 'message' => 'Метод не поддерживается.']);
    }
    requireAuthAndCsrf();
    $body = json_decode((string)file_get_contents('php://input'), true);
    $id = is_array($body) ? trim((string)($body['id'] ?? '')) : '';
    $orders = array_values(array_filter(
        readJsonArray($ordersFile),
        static fn($o): bool => is_array($o) && (string)($o['id'] ?? '') !== $id
    ));
    if (!writeJsonAtomic($ordersFile, $orders)) {
        jsonOut(500, ['ok' => false, 'message' => 'Не удалось удалить заявку.']);
    }
    jsonOut(200, ['ok' => true]);
}

// === CMS Save & Upload ===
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

    $decoded['updatedAt'] = gmdate('c');
    $contentFile = $storageDir . '/content.json';
    if (is_file($contentFile)) {
        @copy($contentFile, $storageDir . '/content.backup.json');
    }
    if (!writeJsonAtomic($contentFile, $decoded)) {
        jsonOut(500, ['ok' => false, 'message' => 'Нет прав на запись в api/storage/.']);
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

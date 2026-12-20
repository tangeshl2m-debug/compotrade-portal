<?php
declare(strict_types=1);

/**
 * Единый обработчик заявок КП (RFQ), вложений BOM и формы обратной связи.
 * Совместим с PHP 8.1+.
 * Отправляет уведомления на email (UTF-8, с вложением при наличии) и опционально в Telegram.
 */

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');

$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath)
    ? require $configPath
    : require __DIR__ . '/config.example.php';

// CORS
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $config['allowed_origins'], true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, false, 'Метод не поддерживается.');
}

function respond(int $status, bool $ok, string $message, array $extra = []): never
{
    http_response_code($status);
    echo json_encode(
        array_merge(['ok' => $ok, 'message' => $message], $extra),
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
    );
    exit;
}

function cleanText(string $value, int $maxLength = 2000): string
{
    $trimmed = trim($value);
    $trimmed = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $trimmed) ?? '';
    if (mb_strlen($trimmed, 'UTF-8') > $maxLength) {
        $trimmed = mb_substr($trimmed, 0, $maxLength, 'UTF-8');
    }
    return $trimmed;
}

function cleanHeaderValue(string $value): string
{
    return str_replace(["\r", "\n", "\0"], '', $value);
}

// 1. Honeypot check
$honeypot = (string)($_POST['website'] ?? '');
if ($honeypot !== '') {
    respond(200, true, 'Запрос принят.', ['requestId' => 'CT-FILTERED']);
}

// 2. Minimum form fill time check
$elapsedMs = (int)($_POST['elapsed_ms'] ?? 0);
if ($elapsedMs > 0 && $elapsedMs < (int)$config['min_submit_elapsed_ms']) {
    respond(429, false, 'Слишком быстрая отправка формы. Повторите попытку.');
}

// 3. Rate limit per IP
$ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
$rateFile = sys_get_temp_dir() . '/compotrade_rfq_rl_' . hash('sha256', $ip) . '.json';
$now = time();
$window = (int)$config['rate_limit_window_seconds'];
$maxReq = (int)$config['rate_limit_max_requests'];
$timestamps = [];

if (is_file($rateFile)) {
    $raw = @file_get_contents($rateFile);
    $decoded = $raw !== false ? json_decode($raw, true) : null;
    if (is_array($decoded)) {
        $timestamps = array_values(array_filter(
            $decoded,
            static fn($t): bool => is_int($t) && ($now - $t) < $window
        ));
    }
}
if (count($timestamps) >= $maxReq) {
    respond(429, false, 'Превышен лимит отправок с вашего IP. Попробуйте позже.');
}
$timestamps[] = $now;
@file_put_contents($rateFile, json_encode($timestamps), LOCK_EX);

// 4. Optional Yandex SmartCaptcha check
$captchaKey = (string)($config['smartcaptcha_server_key'] ?? '');
if ($captchaKey !== '') {
    $token = cleanText((string)($_POST['smart-token'] ?? ''), 4096);
    if ($token === '') {
        respond(400, false, 'Подтвердите проверку SmartCaptcha.');
    }
    $ch = curl_init('https://smartcaptcha.yandexcloud.net/validate');
    if ($ch !== false) {
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => http_build_query([
                'secret' => $captchaKey,
                'token' => $token,
                'ip' => $ip,
            ]),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 5,
        ]);
        $res = curl_exec($ch);
        curl_close($ch);
        $json = is_string($res) ? json_decode($res, true) : null;
        if (!is_array($json) || ($json['status'] ?? '') !== 'ok') {
            respond(403, false, 'Проверка антиспама не пройдена.');
        }
    }
}

// 5. Consent & field validation (152-FZ)
$type = cleanText((string)($_POST['type'] ?? 'rfq'), 20);
if (!in_array($type, ['rfq', 'contact'], true)) {
    $type = 'rfq';
}

$consent = (string)($_POST['consent'] ?? '0');
if ($consent !== '1') {
    respond(400, false, 'Необходимо согласие на обработку персональных данных (152-ФЗ).');
}

$organization = cleanText((string)($_POST['organization'] ?? ''), 200);
$inn = preg_replace('/\D+/', '', (string)($_POST['inn'] ?? '')) ?? '';
$contact = cleanText((string)($_POST['contact'] ?? ''), 150);
$phone = cleanText((string)($_POST['phone'] ?? ''), 50);
$email = cleanText((string)($_POST['email'] ?? ''), 150);
$comment = cleanText((string)($_POST['comment'] ?? ''), 4000);
$allowAnalogs = ((string)($_POST['allow_analogs'] ?? '0')) === '1';

if ($contact === '' || $phone === '') {
    respond(400, false, 'Заполните обязательные поля: Контактное лицо и Телефон.');
}
if ($type === 'rfq' && $organization === '') {
    respond(400, false, 'Укажите наименование организации.');
}
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(400, false, 'Проверьте корректность адреса электронной почты.');
}

// Parse RFQ items
$items = [];
if ($type === 'rfq') {
    $rawItems = (string)($_POST['items'] ?? '[]');
    $decodedItems = json_decode($rawItems, true);
    if (is_array($decodedItems)) {
        foreach (array_slice($decodedItems, 0, 200) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $pn = cleanText((string)($row['partNumber'] ?? ''), 120);
            if ($pn === '') {
                continue;
            }
            $items[] = [
                'partNumber' => $pn,
                'vendorName' => cleanText((string)($row['vendorName'] ?? ''), 100),
                'title' => cleanText((string)($row['title'] ?? ''), 200),
                'quantity' => max(1, (int)($row['quantity'] ?? 1)),
            ];
        }
    }
}

// Validate optional uploaded BOM file
$attachment = null;
if (isset($_FILES['bom_file']) && is_array($_FILES['bom_file']) && ($_FILES['bom_file']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
    $fileErr = (int)$_FILES['bom_file']['error'];
    if ($fileErr !== UPLOAD_ERR_OK) {
        respond(400, false, 'Ошибка загрузки файла спецификации.');
    }
    $size = (int)($_FILES['bom_file']['size'] ?? 0);
    if ($size <= 0 || $size > (int)$config['max_file_bytes']) {
        respond(400, false, 'Размер файла должен быть не более 10 МБ.');
    }
    $origName = basename((string)($_FILES['bom_file']['name'] ?? 'attachment'));
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    if (!in_array($ext, $config['allowed_extensions'], true)) {
        respond(400, false, 'Недопустимый формат файла.');
    }
    $tmpPath = (string)($_FILES['bom_file']['tmp_name'] ?? '');
    if (!is_uploaded_file($tmpPath)) {
        respond(400, false, 'Некорректная загрузка файла.');
    }
    $attachment = [
        'name' => cleanHeaderValue(preg_replace('/[^\p{L}\p{N}._\- ]+/u', '_', $origName) ?? 'spec.' . $ext),
        'path' => $tmpPath,
        'type' => (string)($_FILES['bom_file']['type'] ?? 'application/octet-stream'),
    ];
}

// Build message body
$requestId = 'CT-' . date('ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));
$subjectLabel = $type === 'rfq'
    ? "Запрос КП {$requestId}" . ($organization !== '' ? " — {$organization}" : '')
    : "Обратная связь {$requestId} — {$contact}";

$lines = [];
$lines[] = "Заявка с сайта compotrade.ru";
$lines[] = "Номер: {$requestId}";
$lines[] = "Тип: " . ($type === 'rfq' ? 'Запрос коммерческого предложения (RFQ)' : 'Обратная связь');
$lines[] = "Дата: " . date('d.m.Y H:i:s');
$lines[] = "IP: {$ip}";
$lines[] = str_repeat('-', 40);
if ($organization !== '') {
    $lines[] = "Организация: {$organization}";
}
if ($inn !== '') {
    $lines[] = "ИНН: {$inn}";
}
$lines[] = "Контактное лицо: {$contact}";
$lines[] = "Телефон: {$phone}";
if ($email !== '') {
    $lines[] = "Email: {$email}";
}
$lines[] = "Согласие 152-ФЗ: получено";
if ($type === 'rfq') {
    $lines[] = 'Подбор аналогов: ' . ($allowAnalogs ? 'да, рассмотрю замены' : 'только оригинал');
}

if (!empty($items)) {
    $lines[] = '';
    $lines[] = 'Позиции запроса (' . count($items) . '):';
    foreach ($items as $idx => $item) {
        $n = $idx + 1;
        $lines[] = "{$n}. {$item['partNumber']} | {$item['vendorName']} | {$item['quantity']} шт. | {$item['title']}";
    }
}

if ($comment !== '') {
    $lines[] = '';
    $lines[] = "Комментарий:";
    $lines[] = $comment;
}

if ($attachment !== null) {
    $lines[] = '';
    $lines[] = "Вложение: {$attachment['name']}";
}

$plainBody = implode("\r\n", $lines);

// 6. Send email (MIME multipart if file attached)
$mailTo = cleanHeaderValue((string)$config['mail_to']);
$mailFrom = cleanHeaderValue((string)$config['mail_from']);
$mailFromName = cleanHeaderValue((string)$config['mail_from_name']);
$encodedSubject = '=?UTF-8?B?' . base64_encode($subjectLabel) . '?=';
$encodedFromName = '=?UTF-8?B?' . base64_encode($mailFromName) . '?=';

$headers = [
    "MIME-Version: 1.0",
    "From: {$encodedFromName} <{$mailFrom}>",
];
if ($email !== '') {
    $headers[] = 'Reply-To: ' . cleanHeaderValue($email);
}

if ($attachment !== null) {
    $boundary = '==CT_' . bin2hex(random_bytes(8));
    $headers[] = "Content-Type: multipart/mixed; boundary=\"{$boundary}\"";

    $fileContent = file_get_contents($attachment['path']);
    $encodedFile = $fileContent !== false ? chunk_split(base64_encode($fileContent)) : '';
    $encodedFileName = '=?UTF-8?B?' . base64_encode($attachment['name']) . '?=';

    $messageBody = "--{$boundary}\r\n"
        . "Content-Type: text/plain; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($plainBody)) . "\r\n"
        . "--{$boundary}\r\n"
        . "Content-Type: application/octet-stream; name=\"{$encodedFileName}\"\r\n"
        . "Content-Disposition: attachment; filename=\"{$encodedFileName}\"\r\n"
        . "Content-Transfer-Encoding: base64\r\n\r\n"
        . $encodedFile . "\r\n"
        . "--{$boundary}--\r\n";
} else {
    $headers[] = "Content-Type: text/plain; charset=UTF-8";
    $headers[] = "Content-Transfer-Encoding: base64";
    $messageBody = chunk_split(base64_encode($plainBody));
}

$mailSent = @mail($mailTo, $encodedSubject, $messageBody, implode("\r\n", $headers));

// 7. Optional Telegram notification
$tgSent = false;
$tgToken = (string)($config['telegram_bot_token'] ?? '');
$tgChatId = (string)($config['telegram_chat_id'] ?? '');
if ($tgToken !== '' && $tgChatId !== '' && function_exists('curl_init')) {
    $tgText = mb_substr($plainBody, 0, 3900, 'UTF-8');
    $ch = curl_init("https://api.telegram.org/bot{$tgToken}/sendMessage");
    if ($ch !== false) {
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => http_build_query([
                'chat_id' => $tgChatId,
                'text' => $tgText,
                'disable_web_page_preview' => true,
            ]),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 8,
        ]);
        $tgResp = curl_exec($ch);
        curl_close($ch);
        $tgJson = is_string($tgResp) ? json_decode($tgResp, true) : null;
        $tgSent = is_array($tgJson) && ($tgJson['ok'] ?? false) === true;
    }

    if ($attachment !== null) {
        $chDoc = curl_init("https://api.telegram.org/bot{$tgToken}/sendDocument");
        if ($chDoc !== false) {
            curl_setopt_array($chDoc, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => [
                    'chat_id' => $tgChatId,
                    'caption' => "Файл спецификации к заявке {$requestId}",
                    'document' => new CURLFile($attachment['path'], $attachment['type'], $attachment['name']),
                ],
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 15,
            ]);
            curl_exec($chDoc);
            curl_close($chDoc);
        }
    }
}

if (!$mailSent && !$tgSent) {
    respond(500, false, 'Не удалось доставить заявку. Пожалуйста, напишите на info@compotrade.ru или позвоните +7 (343) 371-01-04.');
}

respond(200, true, 'Заявка успешно отправлена.', ['requestId' => $requestId]);

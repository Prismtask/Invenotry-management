<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/http.php';
require_once __DIR__ . '/../lib/uploads.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($method !== 'POST') {
        send_json(405, ['error' => 'Only POST is supported.']);
    }

    if (!is_admin()) {
        send_json(401, ['error' => 'Admin sign-in required.']);
    }

    $file = $_FILES['file'] ?? null;
    if (!is_array($file)) {
        send_json(400, ['error' => 'Choose a file to upload.']);
    }

    $attachment = store_attachment($file);
    if ($attachment === null) {
        send_json(400, ['error' => 'Attachment must be a JPG, PNG, WEBP, GIF or PDF of 4 MB or less.']);
    }

    send_json(201, ['attachment' => $attachment]);
} catch (Throwable $e) {
    error_log('Inventory attachment: ' . $e->getMessage());
    send_json(500, ['error' => 'Server error.']);
}

<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/items.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function send_json(int $status, $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = db();

    if ($method === 'GET') {
        send_json(200, fetch_items($pdo));
    }

    if ($method === 'POST') {
        $body = file_get_contents('php://input');
        if ($body === false || strlen($body) > 100 * 1024) {
            send_json(400, ['error' => 'Body must be JSON.']);
        }

        $raw = json_decode($body, true);
        if (!is_array($raw)) {
            send_json(400, ['error' => 'Body must be JSON.']);
        }

        $item = clean_item($raw);
        if ($item === null) {
            send_json(400, ['error' => 'Item needs a name, a quantity of 1 or more, an authorizer and a valid zone.']);
        }

        try {
            insert_item($pdo, $item);
        } catch (PDOException $e) {
            if ((int) ($e->errorInfo[1] ?? 0) === 1062) {
                send_json(409, ['error' => 'An item with this id already exists.']);
            }
            throw $e;
        }

        send_json(201, $item);
    }

    send_json(405, ['error' => 'Only GET and POST are supported.']);
} catch (Throwable $e) {
    error_log('Inventory API: ' . $e->getMessage());
    send_json(500, ['error' => 'Server error.']);
}

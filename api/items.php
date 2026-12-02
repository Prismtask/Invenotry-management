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

/** Read and decode a JSON request body, or null when it is missing, too large or invalid. */
function read_json_body(): ?array
{
    $body = file_get_contents('php://input');
    if ($body === false || $body === '' || strlen($body) > 100 * 1024) {
        return null;
    }

    $raw = json_decode($body, true);

    return is_array($raw) ? $raw : null;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $pdo = db();

    if ($method === 'GET') {
        send_json(200, fetch_items($pdo));
    }

    $id = trim((string) ($_GET['id'] ?? ''));

    if ($method === 'POST') {
        $raw = read_json_body();
        if ($raw === null) {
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

    if ($method === 'PUT' || $method === 'DELETE') {
        if ($id === '' || !preg_match('/^[A-Za-z0-9_-]{1,32}$/', $id)) {
            send_json(400, ['error' => 'Provide a valid item id in the query string (?id=...).']);
        }

        if ($method === 'DELETE') {
            if (!delete_item($pdo, $id)) {
                send_json(404, ['error' => 'Item not found.']);
            }

            send_json(200, ['deleted' => $id]);
        }

        $raw = read_json_body();
        if ($raw === null) {
            send_json(400, ['error' => 'Body must be JSON.']);
        }

        $raw['id'] = $id; // the item named in the URL is always the one updated
        $item = clean_item($raw);
        if ($item === null) {
            send_json(400, ['error' => 'Item needs a name, a quantity of 1 or more, an authorizer and a valid zone.']);
        }

        if (!update_item($pdo, $item)) {
            send_json(404, ['error' => 'Item not found.']);
        }

        send_json(200, $item);
    }

    send_json(405, ['error' => 'Only GET, POST, PUT and DELETE are supported.']);
} catch (Throwable $e) {
    error_log('Inventory API: ' . $e->getMessage());
    send_json(500, ['error' => 'Server error.']);
}

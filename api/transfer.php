<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/http.php';
require_once __DIR__ . '/../lib/movements.php';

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

    $raw = read_json_body();
    if ($raw === null) {
        send_json(400, ['error' => 'Body must be JSON.']);
    }

    $itemId = (string) ($raw['item_id'] ?? '');
    if (!preg_match('/^[A-Za-z0-9_-]{1,32}$/', $itemId)) {
        send_json(400, ['error' => 'Choose an item.']);
    }

    $qty = filter_var($raw['qty'] ?? null, FILTER_VALIDATE_INT);
    if ($qty === false || $qty < 1 || $qty > 1000000) {
        send_json(400, ['error' => 'Quantity has to be 1 or more.']);
    }

    $toRoom = strtolower((string) ($raw['to_room'] ?? ''));
    $toZone = $raw['to_zone'] ?? null;
    if (!is_array($toZone)) {
        send_json(400, ['error' => 'Choose a destination location.']);
    }

    $authorizer = trim((string) ($raw['authorizer'] ?? ''));
    $note = trim((string) ($raw['note'] ?? ''));

    $pdo = db();

    try {
        $result = transfer_stock($pdo, $itemId, $qty, $toRoom, $toZone, $authorizer, $note);
    } catch (DomainException $e) {
        send_json(409, ['error' => $e->getMessage()]);
    } catch (InvalidArgumentException $e) {
        send_json(400, ['error' => $e->getMessage()]);
    }

    if ($result === null) {
        send_json(404, ['error' => 'Item not found.']);
    }

    send_json(201, $result);
} catch (Throwable $e) {
    error_log('Inventory transfer: ' . $e->getMessage());
    send_json(500, ['error' => 'Server error.']);
}

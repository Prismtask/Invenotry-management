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
    // Movement history includes internal notes, so both reading and writing
    // require the admin session.
    if (!is_admin()) {
        send_json(401, ['error' => 'Admin sign-in required.']);
    }

    $pdo = db();

    if ($method === 'GET') {
        $itemId = trim((string) ($_GET['item_id'] ?? ''));
        if ($itemId !== '' && !preg_match('/^[A-Za-z0-9_-]{1,32}$/', $itemId)) {
            send_json(400, ['error' => 'Invalid item id.']);
        }

        $filterId = $itemId !== '' ? $itemId : null;

        // ?page= gives the paged ledger; ?limit= keeps the compact array used by
        // the dashboard and the per-item history panel.
        if (isset($_GET['page'])) {
            $page = filter_var($_GET['page'], FILTER_VALIDATE_INT);
            $page = $page === false ? 1 : max(1, $page);

            $perPage = filter_var($_GET['per_page'] ?? 20, FILTER_VALIDATE_INT);
            $perPage = $perPage === false ? 20 : max(1, min(100, $perPage));

            $total = count_movements($pdo, $filterId);
            $pages = max(1, (int) ceil($total / $perPage));
            $page = min($page, $pages);

            send_json(200, [
                'movements' => fetch_movements($pdo, $filterId, $perPage, ($page - 1) * $perPage),
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'pages' => $pages,
            ]);
        }

        $limit = filter_var($_GET['limit'] ?? 50, FILTER_VALIDATE_INT);

        send_json(200, fetch_movements($pdo, $filterId, $limit === false ? 50 : $limit));
    }

    if ($method === 'POST') {
        $raw = read_json_body();
        if ($raw === null) {
            send_json(400, ['error' => 'Body must be JSON.']);
        }

        $itemId = (string) ($raw['item_id'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_-]{1,32}$/', $itemId)) {
            send_json(400, ['error' => 'Choose an item.']);
        }

        $delta = filter_var($raw['delta'] ?? null, FILTER_VALIDATE_INT);
        if ($delta === false || $delta < -1000000 || $delta > 1000000) {
            send_json(400, ['error' => 'Quantity change has to be a whole number.']);
        }

        $status = null;
        if (array_key_exists('status', $raw) && $raw['status'] !== null && $raw['status'] !== '') {
            $status = (string) $raw['status'];
            if (!in_array($status, ITEM_STATUSES, true)) {
                send_json(400, ['error' => 'Choose a valid status.']);
            }
        }

        if ($delta === 0 && $status === null) {
            send_json(400, ['error' => 'Change the quantity or the status.']);
        }

        $note = trim((string) ($raw['note'] ?? ''));
        $authorizer = trim((string) ($raw['authorizer'] ?? ''));
        if ($authorizer === '') {
            $authorizer = 'Admin';
        }

        try {
            $result = record_movement($pdo, $itemId, $delta, $status, $note, $authorizer);
        } catch (DomainException $e) {
            send_json(409, ['error' => $e->getMessage()]);
        }
        if ($result === null) {
            send_json(404, ['error' => 'Item not found.']);
        }

        send_json(201, $result);
    }

    send_json(405, ['error' => 'Only GET and POST are supported.']);
} catch (Throwable $e) {
    error_log('Inventory movements: ' . $e->getMessage());
    send_json(500, ['error' => 'Server error.']);
}

<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/lib/items.php';
require_once __DIR__ . '/lib/auth.php';

header('Content-Type: text/plain; charset=utf-8');

// Seeding through a browser needs an admin session, so a stranger cannot
// trigger writes on the live site. The CLI is always allowed so a fresh
// server can be seeded before anyone has signed in.
if (PHP_SAPI !== 'cli' && !is_admin()) {
    http_response_code(403);
    echo "Admin sign-in required. Sign in on the site first, or run from a terminal:\n";
    echo "  php install.php\n";
    exit;
}

// The 12 starter records that used to live in items.json.
$seed = [
    ['id' => 'w1', 'room' => 'warehouse', 'name' => 'Camping kits', 'qty' => 24, 'authorizer' => 'Siti', 'project' => null, 'zone' => ['type' => 'floor', 'x' => 1.5, 'z' => 1.2]],
    ['id' => 'w2', 'room' => 'warehouse', 'name' => 'Tent frames', 'qty' => 8, 'authorizer' => 'Siti', 'project' => 'PRJ-104', 'zone' => ['type' => 'floor', 'x' => 2.9, 'z' => 1.9]],
    ['id' => 'w3', 'room' => 'warehouse', 'name' => 'Safety helmets', 'qty' => 60, 'authorizer' => 'Daniel', 'project' => null, 'zone' => ['type' => 'floor', 'x' => 4.3, 'z' => 3.2]],
    ['id' => 'w4', 'room' => 'warehouse', 'name' => 'First aid boxes', 'qty' => 12, 'authorizer' => 'Aina', 'project' => null, 'zone' => ['type' => 'floor', 'x' => 4.6, 'z' => 4.9]],
    ['id' => 'w5', 'room' => 'warehouse', 'name' => 'Standing banners', 'qty' => 6, 'authorizer' => 'Daniel', 'project' => 'PRJ-097', 'zone' => ['type' => 'floor', 'x' => 1.3, 'z' => 4.4]],
    ['id' => 't1', 'room' => 'training', 'name' => 'VXOW speaker sets', 'qty' => 6, 'authorizer' => 'Aina', 'project' => null, 'zone' => ['type' => 'cabinet', 'level' => 'A', 'bay' => 1]],
    ['id' => 't2', 'room' => 'training', 'name' => 'Canon ink cartridges', 'qty' => 18, 'authorizer' => 'Daniel', 'project' => 'PRJ-112', 'zone' => ['type' => 'cabinet', 'level' => 'B', 'bay' => 1]],
    ['id' => 't3', 'room' => 'training', 'name' => 'Network cables', 'qty' => 40, 'authorizer' => 'Siti', 'project' => null, 'zone' => ['type' => 'cabinet', 'level' => 'A', 'bay' => 4]],
    ['id' => 't4', 'room' => 'training', 'name' => 'A4 paper reams', 'qty' => 25, 'authorizer' => 'Aina', 'project' => 'PRJ-112', 'zone' => ['type' => 'cabinet', 'level' => 'B', 'bay' => 5]],
    ['id' => 't5', 'room' => 'training', 'name' => 'Records files', 'qty' => 14, 'authorizer' => 'Daniel', 'project' => null, 'zone' => ['type' => 'table']],
    ['id' => 't6', 'room' => 'training', 'name' => 'Masking tape', 'qty' => 9, 'authorizer' => 'Siti', 'project' => null, 'zone' => ['type' => 'cabinet', 'level' => 'B', 'bay' => 3]],
    ['id' => 't7', 'room' => 'training', 'name' => 'Tripod stands', 'qty' => 4, 'authorizer' => 'Aina', 'project' => 'PRJ-097', 'zone' => ['type' => 'cabinet', 'level' => 'A', 'bay' => 2]],
];

try {
    $pdo = db();
    $existing = count_items($pdo);

    if ($existing > 0) {
        echo "inventory_management already contains $existing item(s). Nothing to seed.\n";
        echo "Open the home page to use the inventory.\n";
        exit;
    }

    $pdo->beginTransaction();
    foreach ($seed as $raw) {
        $item = clean_item($raw);
        if ($item !== null) {
            insert_item($pdo, $item);
        }
    }
    $pdo->commit();

    echo 'Database inventory_management is ready and seeded with ' . count_items($pdo) . " items.\n";
    echo "Open index.php to use the inventory.\n";
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    error_log('Inventory install: ' . $e->getMessage());
    echo 'Setup failed: ' . $e->getMessage() . "\n";
}

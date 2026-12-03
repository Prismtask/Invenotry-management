<?php
declare(strict_types=1);

/**
 * Demo data helper: adds paired demo movements to the database configured in
 * db.php. Quantities are not changed (each pair nets to zero). Run from the
 * command line and type "seed" to confirm:
 *
 *   php tools/seed-movements.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("This script only runs from the command line.\n");
}

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/items.php';

$pdo = db();
$items = $pdo->query(
    'SELECT id, room, name, authorizer, zone_type, zone_level, zone_bay, zone_x, zone_z
     FROM items ORDER BY seq LIMIT 8'
)->fetchAll();

if (!$items) {
    exit("No items found; add a few items first.\n");
}

echo "This inserts demo movements into the database configured in db.php.\n";
echo "Quantities are NOT changed: every pair of rows nets to zero.\n";
echo "Type 'seed' to continue: ";

$answer = trim((string) fgets(STDIN));
if ($answer !== 'seed') {
    exit("Cancelled.\n");
}

$notesOut = ['Demo issued to workshop', 'Demo used for training', 'Demo moved to an event'];
$notesIn = ['Demo restock', 'Demo delivery received', 'Demo returned to store'];
$statuses = ['in_stock', 'in_use', 'to_label'];
$authorizers = ['Siti', 'Daniel', 'Aina', 'Demo'];

$insert = $pdo->prepare(
    'INSERT INTO movements (item_id, delta, status, room, location, note, authorizer, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);

$count = 0;
$now = time();

foreach ($items as $index => $item) {
    $location = row_location_label($item);

    for ($round = 0; $round < 5; $round += 1) {
        $qty = 1 + (($index + $round) % 5);
        $status = $statuses[($index + $round) % 3];
        $authorizer = $authorizers[($index + $round) % 4];
        $when = date('Y-m-d H:i:s', $now - (($round * 3 + 2) * 3600) - ($index * 1500));

        $insert->execute([
            $item['id'], -$qty, $status, $item['room'], $location,
            $notesOut[$round % 3] . ' (demo)', $authorizer, $when,
        ]);
        $insert->execute([
            $item['id'], $qty, $status, $item['room'], $location,
            $notesIn[$round % 3] . ' (demo)', $authorizer, $when,
        ]);
        $count += 2;
    }
}

echo "Inserted $count demo movements across " . count($items) . " items.\n";

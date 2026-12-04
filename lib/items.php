<?php
declare(strict_types=1);

require_once __DIR__ . '/uploads.php';

/**
 * Validate and normalise one submitted item.
 * Returns null when the item is not acceptable, mirroring the old Node server.
 */
function clean_item(array $raw): ?array
{
    $name = trim((string) ($raw['name'] ?? ''));
    $authorizer = trim((string) ($raw['authorizer'] ?? ''));
    $qty = filter_var($raw['qty'] ?? null, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1],
    ]);
    $projectValue = $raw['project'] ?? null;
    $project = $projectValue === null || $projectValue === '' ? null : trim((string) $projectValue);
    $zone = $raw['zone'] ?? null;

    $serialValue = $raw['serial'] ?? null;
    $serial = null;
    if ($serialValue !== null) {
        $serial = trim((string) $serialValue);
        if ($serial === '') {
            $serial = null;
        } elseif (strlen($serial) > 64) {
            return null;
        }
    }

    if ($name === '' || $authorizer === '' || $qty === false || !is_array($zone)) {
        return null;
    }

    // A serial belongs to one physical unit, so serialized rows hold exactly 1.
    if ($serial !== null && (int) $qty !== 1) {
        return null;
    }

    $type = (string) ($zone['type'] ?? '');
    if (!in_array($type, ['cabinet', 'table', 'floor'], true)) {
        return null;
    }

    $id = (string) preg_replace('/[^A-Za-z0-9_-]/', '', (string) ($raw['id'] ?? ''));
    $id = substr($id, 0, 32);
    if ($id === '') {
        $id = 'u' . base_convert((string) time(), 10, 36) . bin2hex(random_bytes(2));
    }

    $item = [
        'id' => $id,
        'room' => substr(trim((string) ($raw['room'] ?? '')), 0, 20),
        'name' => $name,
        'serial' => $serial,
        'qty' => (int) $qty,
        'authorizer' => $authorizer,
        'project' => $project,
        'zone' => ['type' => $type],
    ];

    if ($type === 'cabinet') {
        $level = trim((string) ($zone['level'] ?? ''));
        $item['zone']['level'] = $level === '' ? 'A' : substr($level, 0, 1);

        $bay = filter_var($zone['bay'] ?? 1, FILTER_VALIDATE_INT);
        $item['zone']['bay'] = ($bay === false || $bay < 1) ? 1 : $bay;
    } elseif ($type === 'floor') {
        $item['zone']['x'] = is_numeric($zone['x'] ?? null) ? (float) $zone['x'] : 0.0;
        $item['zone']['z'] = is_numeric($zone['z'] ?? null) ? (float) $zone['z'] : 0.0;
    }

    // An absent key leaves an existing attachment alone on update; an explicit
    // null removes it. A present object must point at one of our stored uploads.
    if (array_key_exists('attachment', $raw)) {
        $attachment = null;
        $rawAttachment = $raw['attachment'];
        if ($rawAttachment !== null) {
            if (!is_array($rawAttachment)) {
                return null;
            }

            $path = (string) ($rawAttachment['path'] ?? '');
            if (!preg_match(ATTACHMENT_PATH_PATTERN, $path)) {
                return null;
            }

            $name = trim((string) ($rawAttachment['name'] ?? ''));
            $attachment = [
                'path' => $path,
                'name' => substr($name !== '' ? $name : basename($path), 0, 120),
                'type' => substr((string) ($rawAttachment['type'] ?? ''), 0, 80),
            ];
        }

        $item['attachment'] = $attachment;
    }

    return $item;
}

/** Read every item (or one room) in insertion order, shaped like the old JSON. */
function fetch_items(PDO $pdo, ?string $room = null): array
{
    if ($room !== null) {
        $stmt = $pdo->prepare('SELECT * FROM items WHERE room = ? ORDER BY seq');
        $stmt->execute([$room]);
    } else {
        $stmt = $pdo->query('SELECT * FROM items ORDER BY seq');
    }

    $items = [];
    foreach ($stmt->fetchAll() as $row) {
        $zone = ['type' => $row['zone_type']];
        if ($row['zone_type'] === 'cabinet') {
            $zone['level'] = $row['zone_level'];
            $zone['bay'] = (int) $row['zone_bay'];
        } elseif ($row['zone_type'] === 'floor') {
            $zone['x'] = (float) $row['zone_x'];
            $zone['z'] = (float) $row['zone_z'];
        }

        $items[] = [
            'id' => $row['id'],
            'room' => $row['room'],
            'name' => $row['name'],
            'serial' => $row['serial'] ?? null,
            'qty' => (int) $row['qty'],
            'status' => $row['status'] ?? 'in_stock',
            'authorizer' => $row['authorizer'],
            'project' => $row['project'],
            'zone' => $zone,
            'attachment' => empty($row['attachment_path']) ? null : [
                'path' => $row['attachment_path'],
                'name' => $row['attachment_name'] ?? '',
                'type' => $row['attachment_type'] ?? '',
            ],
        ];
    }

    return $items;
}

/** Insert one already-cleaned item. */
function insert_item(PDO $pdo, array $item): void
{
    $stmt = $pdo->prepare(
        'INSERT INTO items
            (id, room, name, serial, qty, authorizer, project, zone_type, zone_level, zone_bay, zone_x, zone_z,
             attachment_path, attachment_name, attachment_type)
         VALUES
            (:id, :room, :name, :serial, :qty, :authorizer, :project, :zone_type, :zone_level, :zone_bay, :zone_x, :zone_z,
             :attachment_path, :attachment_name, :attachment_type)'
    );

    $stmt->execute([
        ':id' => $item['id'],
        ':room' => $item['room'],
        ':name' => $item['name'],
        ':serial' => $item['serial'] ?? null,
        ':qty' => $item['qty'],
        ':authorizer' => $item['authorizer'],
        ':project' => $item['project'],
        ':zone_type' => $item['zone']['type'],
        ':zone_level' => $item['zone']['level'] ?? null,
        ':zone_bay' => $item['zone']['bay'] ?? null,
        ':zone_x' => $item['zone']['x'] ?? null,
        ':zone_z' => $item['zone']['z'] ?? null,
        ':attachment_path' => $item['attachment']['path'] ?? null,
        ':attachment_name' => $item['attachment']['name'] ?? null,
        ':attachment_type' => $item['attachment']['type'] ?? null,
    ]);
}

function count_items(PDO $pdo): int
{
    return (int) $pdo->query('SELECT COUNT(*) FROM items')->fetchColumn();
}

/** Human name for a room key. */
function room_label(string $room): string
{
    return $room === 'training' ? 'Training room' : 'Warehouse';
}

/** Build a readable location from zone columns ("A2", "Table", "Floor"). */
function zone_location_label(?string $type, ?string $level, $bay, $x, $z): string
{
    if ($type === 'cabinet') {
        return (string) $level . (string) (int) $bay;
    }
    if ($type === 'table') {
        return 'Table';
    }
    if ($type === 'floor') {
        return 'Floor';
    }

    return '';
}

/** Location label for a database row. */
function row_location_label(array $row): string
{
    return zone_location_label(
        $row['zone_type'] ?? null,
        $row['zone_level'] ?? null,
        $row['zone_bay'] ?? null,
        $row['zone_x'] ?? null,
        $row['zone_z'] ?? null
    );
}

/** Location label for a cleaned item array. */
function item_location_label(array $item): string
{
    $zone = $item['zone'] ?? [];

    return zone_location_label(
        $zone['type'] ?? null,
        $zone['level'] ?? null,
        $zone['bay'] ?? null,
        $zone['x'] ?? null,
        $zone['z'] ?? null
    );
}

/** True when an item with this id is already stored. */
function item_exists(PDO $pdo, string $id): bool
{
    $stmt = $pdo->prepare('SELECT 1 FROM items WHERE id = ?');
    $stmt->execute([$id]);

    return $stmt->fetchColumn() !== false;
}

/** The attachment path stored on one item, or null when it has none. */
function fetch_attachment_path(PDO $pdo, string $id): ?string
{
    $stmt = $pdo->prepare('SELECT attachment_path FROM items WHERE id = ?');
    $stmt->execute([$id]);
    $path = $stmt->fetchColumn();

    return is_string($path) && $path !== '' ? $path : null;
}

/** The quantity and status stored on one item, or null when it is missing. */
function fetch_item_qty_status(PDO $pdo, string $id): ?array
{
    $stmt = $pdo->prepare(
        'SELECT qty, status, room, zone_type, zone_level, zone_bay, zone_x, zone_z
         FROM items WHERE id = ?'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if ($row === false) {
        return null;
    }

    return [
        'qty' => (int) $row['qty'],
        'status' => (string) $row['status'],
        'room' => (string) $row['room'],
        'location' => row_location_label($row),
    ];
}

/**
 * Update one existing item's editable fields. The room is left untouched, so an
 * edit cannot move a line to another space. Returns false for an unknown id.
 */
function update_item(PDO $pdo, array $item): bool
{
    if (!item_exists($pdo, $item['id'])) {
        return false;
    }

    $hasAttachment = array_key_exists('attachment', $item);
    $sql = 'UPDATE items SET
            name = :name,
            serial = :serial,
            qty = :qty,
            authorizer = :authorizer,
            project = :project,
            zone_type = :zone_type,
            zone_level = :zone_level,
            zone_bay = :zone_bay,
            zone_x = :zone_x,
            zone_z = :zone_z';
    if ($hasAttachment) {
        $sql .= ',
            attachment_path = :attachment_path,
            attachment_name = :attachment_name,
            attachment_type = :attachment_type';
    }
    $sql .= '
         WHERE id = :id';

    $params = [
        ':id' => $item['id'],
        ':name' => $item['name'],
        ':serial' => $item['serial'] ?? null,
        ':qty' => $item['qty'],
        ':authorizer' => $item['authorizer'],
        ':project' => $item['project'],
        ':zone_type' => $item['zone']['type'],
        ':zone_level' => $item['zone']['level'] ?? null,
        ':zone_bay' => $item['zone']['bay'] ?? null,
        ':zone_x' => $item['zone']['x'] ?? null,
        ':zone_z' => $item['zone']['z'] ?? null,
    ];
    if ($hasAttachment) {
        $params[':attachment_path'] = $item['attachment']['path'] ?? null;
        $params[':attachment_name'] = $item['attachment']['name'] ?? null;
        $params[':attachment_type'] = $item['attachment']['type'] ?? null;
    }

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    return true;
}

/** Delete one item and its movement history. Returns false when the id is unknown. */
function delete_item(PDO $pdo, string $id): bool
{
    $stmt = $pdo->prepare('DELETE FROM items WHERE id = ?');
    $stmt->execute([$id]);
    if ($stmt->rowCount() === 0) {
        return false;
    }

    $pdo->prepare('DELETE FROM movements WHERE item_id = ?')->execute([$id]);

    return true;
}

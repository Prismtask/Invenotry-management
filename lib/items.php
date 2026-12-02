<?php
declare(strict_types=1);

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

    if ($name === '' || $authorizer === '' || $qty === false || !is_array($zone)) {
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
            'qty' => (int) $row['qty'],
            'authorizer' => $row['authorizer'],
            'project' => $row['project'],
            'zone' => $zone,
        ];
    }

    return $items;
}

/** Insert one already-cleaned item. */
function insert_item(PDO $pdo, array $item): void
{
    $stmt = $pdo->prepare(
        'INSERT INTO items
            (id, room, name, qty, authorizer, project, zone_type, zone_level, zone_bay, zone_x, zone_z)
         VALUES
            (:id, :room, :name, :qty, :authorizer, :project, :zone_type, :zone_level, :zone_bay, :zone_x, :zone_z)'
    );

    $stmt->execute([
        ':id' => $item['id'],
        ':room' => $item['room'],
        ':name' => $item['name'],
        ':qty' => $item['qty'],
        ':authorizer' => $item['authorizer'],
        ':project' => $item['project'],
        ':zone_type' => $item['zone']['type'],
        ':zone_level' => $item['zone']['level'] ?? null,
        ':zone_bay' => $item['zone']['bay'] ?? null,
        ':zone_x' => $item['zone']['x'] ?? null,
        ':zone_z' => $item['zone']['z'] ?? null,
    ]);
}

function count_items(PDO $pdo): int
{
    return (int) $pdo->query('SELECT COUNT(*) FROM items')->fetchColumn();
}

/** True when an item with this id is already stored. */
function item_exists(PDO $pdo, string $id): bool
{
    $stmt = $pdo->prepare('SELECT 1 FROM items WHERE id = ?');
    $stmt->execute([$id]);

    return $stmt->fetchColumn() !== false;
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

    $stmt = $pdo->prepare(
        'UPDATE items SET
            name = :name,
            qty = :qty,
            authorizer = :authorizer,
            project = :project,
            zone_type = :zone_type,
            zone_level = :zone_level,
            zone_bay = :zone_bay,
            zone_x = :zone_x,
            zone_z = :zone_z
         WHERE id = :id'
    );

    $stmt->execute([
        ':id' => $item['id'],
        ':name' => $item['name'],
        ':qty' => $item['qty'],
        ':authorizer' => $item['authorizer'],
        ':project' => $item['project'],
        ':zone_type' => $item['zone']['type'],
        ':zone_level' => $item['zone']['level'] ?? null,
        ':zone_bay' => $item['zone']['bay'] ?? null,
        ':zone_x' => $item['zone']['x'] ?? null,
        ':zone_z' => $item['zone']['z'] ?? null,
    ]);

    return true;
}

/** Delete one item. Returns false when the id is unknown. */
function delete_item(PDO $pdo, string $id): bool
{
    $stmt = $pdo->prepare('DELETE FROM items WHERE id = ?');
    $stmt->execute([$id]);

    return $stmt->rowCount() > 0;
}

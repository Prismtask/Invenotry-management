<?php
declare(strict_types=1);

require_once __DIR__ . '/items.php';

/** Item statuses and the movement ledger that explains every quantity change. */

const ITEM_STATUSES = ['in_stock', 'in_use', 'to_label'];

/** Read recent movements, newest first, optionally for one item. */
function fetch_movements(PDO $pdo, ?string $itemId = null, int $limit = 50, int $offset = 0): array
{
    $limit = max(1, min(200, $limit));
    $offset = max(0, $offset);

    if ($itemId !== null) {
        $stmt = $pdo->prepare(
            'SELECT * FROM movements WHERE item_id = ? ORDER BY seq DESC LIMIT ' . $limit . ' OFFSET ' . $offset
        );
        $stmt->execute([$itemId]);
    } else {
        $stmt = $pdo->query(
            'SELECT * FROM movements ORDER BY seq DESC LIMIT ' . $limit . ' OFFSET ' . $offset
        );
    }

    $movements = [];
    foreach ($stmt->fetchAll() as $row) {
        $movements[] = [
            'id' => (int) $row['seq'],
            'item_id' => $row['item_id'],
            'delta' => (int) $row['delta'],
            'status' => $row['status'],
            'room' => $row['room'],
            'location' => $row['location'],
            'note' => $row['note'],
            'authorizer' => $row['authorizer'],
            'created_at' => $row['created_at'],
        ];
    }

    return $movements;
}

/** Total number of movements, optionally for one item. */
function count_movements(PDO $pdo, ?string $itemId = null): int
{
    if ($itemId !== null) {
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM movements WHERE item_id = ?');
        $stmt->execute([$itemId]);
        return (int) $stmt->fetchColumn();
    }

    return (int) $pdo->query('SELECT COUNT(*) FROM movements')->fetchColumn();
}

/**
 * Apply one stock movement and record it in the ledger. Returns the updated
 * item summary plus the movement, or null when the item does not exist.
 * Throws DomainException when the movement would take quantity below zero.
 */
function record_movement(PDO $pdo, string $itemId, int $delta, ?string $status, string $note, string $authorizer): ?array
{
    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare(
            'SELECT qty, status, room, serial, zone_type, zone_level, zone_bay, zone_x, zone_z
             FROM items WHERE id = ? FOR UPDATE'
        );
        $stmt->execute([$itemId]);
        $row = $stmt->fetch();
        if ($row === false) {
            $pdo->rollBack();
            return null;
        }

        $nextQty = (int) $row['qty'] + $delta;
        if ($nextQty < 0) {
            $pdo->rollBack();
            throw new DomainException('Only ' . (int) $row['qty'] . ' in stock.');
        }
        if (!empty($row['serial']) && $nextQty > 1) {
            $pdo->rollBack();
            throw new DomainException('Serialized items are one unit per row.');
        }

        $nextStatus = $status ?? $row['status'];
        if (!in_array($nextStatus, ITEM_STATUSES, true)) {
            $pdo->rollBack();
            throw new InvalidArgumentException('Unknown status.');
        }

        $update = $pdo->prepare('UPDATE items SET qty = ?, status = ? WHERE id = ?');
        $update->execute([$nextQty, $nextStatus, $itemId]);

        $movement = log_movement(
            $pdo,
            $itemId,
            $delta,
            $nextStatus,
            (string) $row['room'],
            row_location_label($row),
            $note,
            $authorizer
        );

        $pdo->commit();

        return [
            'item' => ['id' => $itemId, 'qty' => $nextQty, 'status' => $nextStatus],
            'movement' => $movement,
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/** Insert one movement row without changing the item (used for direct edits). */
function log_movement(PDO $pdo, string $itemId, int $delta, string $status, string $room, string $location, string $note, string $authorizer): array
{
    $note = substr($note, 0, 255);
    $location = substr($location, 0, 32);
    $authorizer = substr($authorizer, 0, 80);

    $stmt = $pdo->prepare(
        'INSERT INTO movements (item_id, delta, status, room, location, note, authorizer)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([$itemId, $delta, $status, $room, $location, $note, $authorizer]);

    return [
        'id' => (int) $pdo->lastInsertId(),
        'item_id' => $itemId,
        'delta' => $delta,
        'status' => $status,
        'room' => $room,
        'location' => $location,
        'note' => $note,
        'authorizer' => $authorizer,
    ];
}

/**
 * Move part (or all) of one item's stock to the other room as a new item.
 * Returns the updated source, the destination item and both movements, or null
 * when the source item does not exist.
 */
function transfer_stock(PDO $pdo, string $itemId, int $qty, string $toRoom, array $toZone, string $authorizer, string $note): ?array
{
    if ($qty < 1) {
        throw new InvalidArgumentException('Quantity has to be 1 or more.');
    }

    $toRoom = strtolower($toRoom);
    if (!in_array($toRoom, ['warehouse', 'training'], true)) {
        throw new InvalidArgumentException('Choose a destination room.');
    }

    $pdo->beginTransaction();

    try {
        $stmt = $pdo->prepare('SELECT * FROM items WHERE id = ? FOR UPDATE');
        $stmt->execute([$itemId]);
        $source = $stmt->fetch();
        if ($source === false) {
            $pdo->rollBack();
            return null;
        }

        if ($toRoom === $source['room']) {
            throw new InvalidArgumentException('Choose the other room.');
        }
        if ($qty > (int) $source['qty']) {
            throw new DomainException('Only ' . (int) $source['qty'] . ' in stock.');
        }

        $type = (string) ($toZone['type'] ?? '');
        if ($toRoom === 'warehouse') {
            if ($type !== 'floor') {
                throw new InvalidArgumentException('Warehouse stock needs a floor spot.');
            }

            $placed = (int) $pdo->query(
                "SELECT COUNT(*) FROM items WHERE room = 'warehouse' AND zone_type = 'floor'"
            )->fetchColumn();
            $toZone = [
                'type' => 'floor',
                'x' => 1.2 + ($placed % 3) * 1.6,
                'z' => 1.1 + min(2, (int) floor($placed / 3)) * 1.5,
            ];
        } elseif (!in_array($type, ['cabinet', 'table'], true)) {
            throw new InvalidArgumentException('Training room stock needs a cabinet bay or the table.');
        }

        $movementAuthorizer = $authorizer !== '' ? $authorizer : (string) $source['authorizer'];
        $sourceRoom = (string) $source['room'];
        $sourceLocation = row_location_label($source);
        $destLocation = zone_location_label(
            $type,
            $toZone['level'] ?? null,
            $toZone['bay'] ?? null,
            $toZone['x'] ?? null,
            $toZone['z'] ?? null
        );
        $suffix = $note !== '' ? ' · ' . $note : '';

        // A serialized row is one physical unit: move the row itself so the
        // serial number stays unique and its history stays with it.
        if (!empty($source['serial'])) {
            if ($qty !== 1) {
                throw new InvalidArgumentException('Serialized items move as one unit.');
            }

            $update = $pdo->prepare(
                'UPDATE items SET room = ?, zone_type = ?, zone_level = ?, zone_bay = ?, zone_x = ?, zone_z = ?
                 WHERE id = ?'
            );
            $update->execute([
                $toRoom,
                $type,
                $toZone['level'] ?? null,
                $toZone['bay'] ?? null,
                $toZone['x'] ?? null,
                $toZone['z'] ?? null,
                $itemId,
            ]);

            $outMovement = log_movement(
                $pdo,
                $itemId,
                -1,
                (string) $source['status'],
                $sourceRoom,
                $sourceLocation,
                'Moved to ' . room_label($toRoom) . ' · ' . $destLocation . $suffix,
                $movementAuthorizer
            );

            $inMovement = log_movement(
                $pdo,
                $itemId,
                1,
                (string) $source['status'],
                $toRoom,
                $destLocation,
                'Received from ' . room_label($sourceRoom) . ' · ' . $sourceLocation . $suffix,
                $movementAuthorizer
            );

            $pdo->commit();

            return [
                'moved' => true,
                'item' => [
                    'id' => $itemId,
                    'room' => $toRoom,
                    'qty' => (int) $source['qty'],
                    'status' => (string) $source['status'],
                    'serial' => (string) $source['serial'],
                    'zone' => $toZone,
                ],
                'movements' => [$outMovement, $inMovement],
            ];
        }

        $destination = clean_item([
            'room' => $toRoom,
            'name' => $source['name'],
            'qty' => $qty,
            'authorizer' => $movementAuthorizer,
            'project' => $source['project'],
            'zone' => $toZone,
        ]);
        if ($destination === null) {
            throw new InvalidArgumentException('Choose a valid destination location.');
        }

        $sourceQty = (int) $source['qty'] - $qty;
        $update = $pdo->prepare('UPDATE items SET qty = ? WHERE id = ?');
        $update->execute([$sourceQty, $itemId]);

        $outMovement = log_movement(
            $pdo,
            $itemId,
            -$qty,
            (string) $source['status'],
            $sourceRoom,
            $sourceLocation,
            'Moved ' . $qty . ' to ' . room_label($toRoom) . ' · ' . $destLocation . $suffix,
            $movementAuthorizer
        );

        insert_item($pdo, $destination);

        $inMovement = log_movement(
            $pdo,
            $destination['id'],
            $qty,
            'in_stock',
            $toRoom,
            $destLocation,
            'Received from ' . room_label($sourceRoom) . ' · ' . $sourceLocation . $suffix,
            $movementAuthorizer
        );

        $pdo->commit();

        return [
            'source' => ['id' => $itemId, 'qty' => $sourceQty, 'status' => $source['status']],
            'destination' => $destination + ['status' => 'in_stock'],
            'movements' => [$outMovement, $inMovement],
        ];
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

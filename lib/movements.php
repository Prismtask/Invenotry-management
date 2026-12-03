<?php
declare(strict_types=1);

/** Item statuses and the movement ledger that explains every quantity change. */

const ITEM_STATUSES = ['in_stock', 'in_use', 'to_label'];

/** Read recent movements, newest first, optionally for one item. */
function fetch_movements(PDO $pdo, ?string $itemId = null, int $limit = 50): array
{
    $limit = max(1, min(200, $limit));

    if ($itemId !== null) {
        $stmt = $pdo->prepare('SELECT * FROM movements WHERE item_id = ? ORDER BY seq DESC LIMIT ' . $limit);
        $stmt->execute([$itemId]);
    } else {
        $stmt = $pdo->query('SELECT * FROM movements ORDER BY seq DESC LIMIT ' . $limit);
    }

    $movements = [];
    foreach ($stmt->fetchAll() as $row) {
        $movements[] = [
            'id' => (int) $row['seq'],
            'item_id' => $row['item_id'],
            'delta' => (int) $row['delta'],
            'status' => $row['status'],
            'note' => $row['note'],
            'authorizer' => $row['authorizer'],
            'created_at' => $row['created_at'],
        ];
    }

    return $movements;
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
        $stmt = $pdo->prepare('SELECT qty, status FROM items WHERE id = ? FOR UPDATE');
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

        $nextStatus = $status ?? $row['status'];
        if (!in_array($nextStatus, ITEM_STATUSES, true)) {
            $pdo->rollBack();
            throw new InvalidArgumentException('Unknown status.');
        }

        $update = $pdo->prepare('UPDATE items SET qty = ?, status = ? WHERE id = ?');
        $update->execute([$nextQty, $nextStatus, $itemId]);

        $movement = log_movement($pdo, $itemId, $delta, $nextStatus, $note, $authorizer);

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
function log_movement(PDO $pdo, string $itemId, int $delta, string $status, string $note, string $authorizer): array
{
    $note = substr($note, 0, 255);
    $authorizer = substr($authorizer, 0, 80);

    $stmt = $pdo->prepare(
        'INSERT INTO movements (item_id, delta, status, note, authorizer)
         VALUES (?, ?, ?, ?, ?)'
    );
    $stmt->execute([$itemId, $delta, $status, $note, $authorizer]);

    return [
        'id' => (int) $pdo->lastInsertId(),
        'item_id' => $itemId,
        'delta' => $delta,
        'status' => $status,
        'note' => $note,
        'authorizer' => $authorizer,
    ];
}

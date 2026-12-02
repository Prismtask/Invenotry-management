<?php
declare(strict_types=1);

/**
 * TEMPORARY read-only database inspector.
 *
 * The access token is an HMAC derived from the server-only DB password in
 * config.local.php, so no secret lives in this file or in git. Compute the
 * expected token with:
 *   php -r 'require "db.php"; echo hash_hmac("sha256", "db-inspect-v1", $pass);'
 * This file is removed from the repository once the inspection is done.
 *
 * Actions (append ?token=...&action=...):
 *   schema        tables, DDL and row counts (default)
 *   query&sql=..  run one read-only statement (SELECT/SHOW/DESCRIBE/EXPLAIN/WITH)
 *   export        full SQL dump (CREATE TABLE + INSERT) for local import
 *   purge         delete this script from the server
 */

require __DIR__ . '/db.php';

$expected = hash_hmac('sha256', 'db-inspect-v1', (string) ($pass ?? ''));
$given = (string) ($_GET['token'] ?? ($_SERVER['HTTP_X_ADMIN_TOKEN'] ?? ''));

if (!hash_equals($expected, $given)) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Not found\n";
    exit;
}

header('Content-Type: text/plain; charset=utf-8');
header('X-Robots-Tag: noindex, nofollow');
set_time_limit(60);

/** Quote a value for a SQL dump, preserving NULL and numbers. */
function dump_value(PDO $pdo, mixed $value): string
{
    if ($value === null) {
        return 'NULL';
    }

    if (is_int($value) || is_float($value)) {
        return (string) $value;
    }

    return $pdo->quote((string) $value);
}

try {
    $pdo = db();
    $action = (string) ($_GET['action'] ?? 'schema');

    if ($action === 'schema') {
        $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
        echo 'database: ' . ($pdo->query('SELECT DATABASE()')->fetchColumn()) . "\n";
        echo 'server: ' . ($pdo->getAttribute(PDO::ATTR_SERVER_VERSION)) . "\n\n";

        foreach ($tables as $table) {
            $quoted = '`' . str_replace('`', '``', (string) $table) . '`';
            $count = (int) $pdo->query("SELECT COUNT(*) FROM $quoted")->fetchColumn();
            $ddl = $pdo->query("SHOW CREATE TABLE $quoted")->fetch(PDO::FETCH_ASSOC);

            echo "===== $table ($count rows) =====\n";
            echo $ddl['Create Table'] . "\n\n";
        }
        exit;
    }

    if ($action === 'query') {
        $sql = trim((string) ($_GET['sql'] ?? ''));
        if ($sql === '') {
            throw new InvalidArgumentException('Missing sql parameter.');
        }
        if (!preg_match('/^\s*(select|show|describe|desc|explain|with)\b/i', $sql)) {
            throw new InvalidArgumentException('Only read-only statements are allowed.');
        }
        if (preg_match('/;\s*\S/', $sql)) {
            throw new InvalidArgumentException('Only one statement at a time.');
        }

        $stmt = $pdo->query($sql);
        $rows = $stmt->fetchAll();
        echo json_encode($rows, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
        exit;
    }

    if ($action === 'export') {
        $tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);

        echo "-- DKIM House Inventory live dump\n";
        echo '-- generated ' . gmdate('c') . "\n\n";
        echo "SET NAMES utf8mb4;\n";
        echo "SET FOREIGN_KEY_CHECKS = 0;\n\n";

        foreach ($tables as $table) {
            $quoted = '`' . str_replace('`', '``', (string) $table) . '`';
            $ddl = $pdo->query("SHOW CREATE TABLE $quoted")->fetch(PDO::FETCH_ASSOC);

            echo "DROP TABLE IF EXISTS $quoted;\n";
            echo $ddl['Create Table'] . ";\n\n";

            $stmt = $pdo->query("SELECT * FROM $quoted");
            $columns = null;

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                if ($columns === null) {
                    $columns = '(`' . implode('`, `', array_keys($row)) . '`)';
                }
                $values = array_map(static fn ($value) => dump_value($pdo, $value), array_values($row));
                echo "INSERT INTO $quoted $columns VALUES (" . implode(', ', $values) . ");\n";
            }

            echo "\n";
        }

        echo "SET FOREIGN_KEY_CHECKS = 1;\n";
        exit;
    }

    if ($action === 'purge') {
        echo @unlink(__FILE__) ? "purged\n" : "could not delete\n";
        exit;
    }

    throw new InvalidArgumentException('Unknown action.');
} catch (Throwable $error) {
    http_response_code(400);
    echo get_class($error) . ': ' . $error->getMessage() . "\n";
}

<?php
declare(strict_types=1);

// MySQL connection settings (XAMPP defaults).
$host = "localhost";
$user = "root";
$pass = "";
$dbname = "inventory_management";

// Shared hosting: create config.local.php next to this file to override the
// four settings above (see config.local.example.php). It is git-ignored and
// excluded from the FTP deploy, so each server keeps its own credentials.
$localConfig = __DIR__ . '/config.local.php';
if (is_file($localConfig)) {
    require $localConfig;
}

/**
 * Shared PDO connection for the inventory.
 *
 * The first call creates the database (if MySQL does not have it yet) and the
 * items table, so a fresh XAMPP install works without importing SQL by hand.
 * The 12 starter items are inserted by install.php, not here.
 */
function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    global $host, $user, $pass, $dbname;

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    try {
        $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $user, $pass, $options);
    } catch (PDOException $e) {
        // 1049 = unknown database: create it, then reconnect.
        if ((int) ($e->errorInfo[1] ?? 0) !== 1049) {
            throw $e;
        }

        try {
            $server = new PDO("mysql:host=$host;charset=utf8mb4", $user, $pass, $options);
            $server->exec("CREATE DATABASE IF NOT EXISTS `$dbname` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $user, $pass, $options);
        } catch (PDOException $createError) {
            // Shared hosts normally forbid CREATE DATABASE, so the database has
            // to be created in the hosting control panel first.
            throw new RuntimeException(
                "Database `$dbname` does not exist and could not be created automatically " .
                '(a shared host usually forbids CREATE DATABASE). Create it in the ' .
                'hosting control panel and set its name/user/password in config.local.php.',
                0,
                $createError
            );
        }
    }

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS items (
            seq INT UNSIGNED NOT NULL AUTO_INCREMENT,
            id VARCHAR(32) NOT NULL,
            room VARCHAR(20) NOT NULL DEFAULT \'\',
            name VARCHAR(120) NOT NULL,
            serial VARCHAR(64) NULL,
            qty INT UNSIGNED NOT NULL,
            status ENUM(\'in_stock\', \'in_use\', \'to_label\') NOT NULL DEFAULT \'in_stock\',
            authorizer VARCHAR(80) NOT NULL,
            project VARCHAR(32) NULL,
            zone_type ENUM(\'cabinet\', \'table\', \'floor\') NOT NULL,
            zone_level CHAR(1) NULL,
            zone_bay TINYINT UNSIGNED NULL,
            zone_x DECIMAL(6,2) NULL,
            zone_z DECIMAL(6,2) NULL,
            attachment_path VARCHAR(255) NULL,
            attachment_name VARCHAR(120) NULL,
            attachment_type VARCHAR(80) NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (seq),
            UNIQUE KEY uq_items_id (id),
            UNIQUE KEY uq_items_serial (serial)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    // Installations created before attachments existed get the three columns added.
    $attachmentColumn = $pdo->query("SHOW COLUMNS FROM items LIKE 'attachment_path'")->fetch();
    if ($attachmentColumn === false) {
        $pdo->exec(
            'ALTER TABLE items
                ADD COLUMN attachment_path VARCHAR(255) NULL AFTER zone_z,
                ADD COLUMN attachment_name VARCHAR(120) NULL AFTER attachment_path,
                ADD COLUMN attachment_type VARCHAR(80) NULL AFTER attachment_name'
        );
    }

    // Installations created before item status existed get the status column.
    $statusColumn = $pdo->query("SHOW COLUMNS FROM items LIKE 'status'")->fetch();
    if ($statusColumn === false) {
        $pdo->exec(
            "ALTER TABLE items
                ADD COLUMN status ENUM('in_stock', 'in_use', 'to_label') NOT NULL DEFAULT 'in_stock' AFTER qty"
        );
    }

    // Serial numbers are per physical unit: unique when present, NULL for bulk
    // rows. MariaDB/MySQL let any number of rows share the NULL value.
    $serialColumn = $pdo->query("SHOW COLUMNS FROM items LIKE 'serial'")->fetch();
    if ($serialColumn === false) {
        $pdo->exec('ALTER TABLE items ADD COLUMN serial VARCHAR(64) NULL AFTER name');
    }
    $serialIndex = $pdo->query("SHOW INDEX FROM items WHERE Key_name = 'uq_items_serial'")->fetch();
    if ($serialIndex === false) {
        $pdo->exec('ALTER TABLE items ADD UNIQUE KEY uq_items_serial (serial)');
    }

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS movements (
            seq INT UNSIGNED NOT NULL AUTO_INCREMENT,
            item_id VARCHAR(32) NOT NULL,
            delta INT NOT NULL,
            status ENUM(\'in_stock\', \'in_use\', \'to_label\') NOT NULL,
            room VARCHAR(20) NOT NULL DEFAULT \'\',
            location VARCHAR(32) NOT NULL DEFAULT \'\',
            note VARCHAR(255) NOT NULL DEFAULT \'\',
            authorizer VARCHAR(80) NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (seq),
            KEY idx_movements_item (item_id, seq)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    // Installations created before movement locations existed get the two columns.
    $movementLocation = $pdo->query("SHOW COLUMNS FROM movements LIKE 'room'")->fetch();
    if ($movementLocation === false) {
        $pdo->exec(
            'ALTER TABLE movements
                ADD COLUMN room VARCHAR(20) NOT NULL DEFAULT \'\' AFTER status,
                ADD COLUMN location VARCHAR(32) NOT NULL DEFAULT \'\' AFTER room'
        );
    }

    return $pdo;
}

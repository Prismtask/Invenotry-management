-- DKIM House Inventory — MySQL schema reference.
-- db.php creates this automatically; run install.php once to seed the 12 starter items.

CREATE DATABASE IF NOT EXISTS `inventory_management`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `inventory_management`;

CREATE TABLE IF NOT EXISTS items (
  seq INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id VARCHAR(32) NOT NULL,
  room VARCHAR(20) NOT NULL DEFAULT '',
  name VARCHAR(120) NOT NULL,
  serial VARCHAR(64) NULL,
  qty INT UNSIGNED NOT NULL,
  status ENUM('in_stock', 'in_use', 'to_label') NOT NULL DEFAULT 'in_stock',
  authorizer VARCHAR(80) NOT NULL,
  project VARCHAR(32) NULL,
  zone_type ENUM('cabinet', 'table', 'floor') NOT NULL,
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS movements (
  seq INT UNSIGNED NOT NULL AUTO_INCREMENT,
  item_id VARCHAR(32) NOT NULL,
  delta INT NOT NULL,
  status ENUM('in_stock', 'in_use', 'to_label') NOT NULL,
  room VARCHAR(20) NOT NULL DEFAULT '',
  location VARCHAR(32) NOT NULL DEFAULT '',
  note VARCHAR(255) NOT NULL DEFAULT '',
  authorizer VARCHAR(80) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (seq),
  KEY idx_movements_item (item_id, seq)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

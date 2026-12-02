# DKIM House Inventory

Inventory register for the DKIM House warehouse and training room, served by
Apache + PHP with a MySQL/MariaDB database.

## Requirements

XAMPP with Apache, PHP 8.1 or later and MySQL/MariaDB.

## Set up

1. Start Apache and MySQL from the XAMPP Control Panel.
2. Run the one-time installer, either:
   - open <http://localhost/Invenotry%20management/install.php>, or
   - run `C:\xampp\php\php.exe install.php` from this folder.
3. Open <http://localhost/Invenotry%20management/>.

`install.php` creates the `inventory_management` database, the `items` table and
the 12 starter records. It is safe to run again: if items already exist it
seeds nothing.

## Database

The connection lives in `db.php`:

```php
$host = "localhost";
$user = "root";
$pass = "";
$dbname = "inventory_management";
```

`db.php` creates the database and table on first use, so the installer is only
needed to load the starter stock. `schema.sql` has the same schema for
reference or import through phpMyAdmin.

## How it works

- `index.php`, `warehouse.php`, `training-room.php` — the pages.
- `app.js` — the register table, 2D plan, 3D model and the add-item form.
- `api/items.php` — JSON API: `GET` lists items, `POST` adds one.
- `install.php` — one-time database seed.
- `lib/items.php` — validation and SQL helpers.

Items added through any room page are written to MySQL via `api/items.php`, so
every browser sees the same register. Opened straight from disk (`file://`),
the pages still work, but additions stay in that browser's localStorage.

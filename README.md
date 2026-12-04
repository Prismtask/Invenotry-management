# DKIM House Inventory

Inventory register for the DKIM House warehouse and training room, served by
Apache + PHP with a MySQL/MariaDB database.

## Requirements

XAMPP with Apache, PHP 8.1 or later and MySQL/MariaDB.

## Set up

1. Start Apache and MySQL from the XAMPP Control Panel.
2. Run the one-time installer, either:
   - sign in as admin on the site, then open
     <http://localhost/Invenotry%20management/install.php>, or
   - run `C:\xampp\php\php.exe install.php` from this folder.
3. Open <http://localhost/Invenotry%20management/>.

`install.php` creates the `inventory_management` database, the `items` table and
the 12 starter records. It is safe to run again: if items already exist it
seeds nothing.

## Database

The connection lives in `db.php`. On XAMPP it defaults to:

```php
$host = "localhost";
$user = "root";
$pass = "";
$dbname = "inventory_management";
```

On XAMPP, `db.php` creates the database and table on first use, so the installer
is only needed to load the starter stock. `schema.sql` has the same schema for
reference or import through phpMyAdmin.

On shared hosting, create the database in the host's control panel (most shared
hosts forbid `CREATE DATABASE`), copy `config.local.example.php` to
`config.local.php`, and fill in the four values. `db.php` loads that file
automatically when present. `config.local.php` is git-ignored and excluded from
deploys, so credentials never reach GitHub.

## Admin passcode

Reading the register is public. Adding, editing and deleting needs an admin
passcode stored as a hash in `config.local.php`:

```php
$adminPasswordHash = password_hash('your passcode', PASSWORD_DEFAULT);
```

Generate the line with:

```
C:\xampp\php\php.exe -r "echo password_hash('your passcode', PASSWORD_DEFAULT), PHP_EOL;"
```

Paste the printed line into `config.local.php` on each server (XAMPP and the
live host). With no hash configured, the API refuses every write and the pages
stay read-only. Sign in with the **Admin** button; five wrong passcodes lock
the form for five minutes, and the session lasts until the browser closes or
you sign out.

## Stock movements and status

Every quantity change is kept in a movement ledger. Signed-in admins can use the
**Stock** button on a register row to:

- add stock (`Stock in`) or remove stock (`Stock out`);
- change the item status without changing the quantity;
- transfer stock to the other room (`Move to other room`), choosing the
destination location there;
- review the ten most recent movements for that item.

Each movement records the room and location where it happened (a cabinet bay
such as `A2`, `Table`, or `Floor`). A transfer writes two linked movements —
one out of the source room and one into the destination room — and creates a
new item line in the destination room with `In stock` status.

Items have one of three statuses:

- **In stock** — available in its recorded location.
- **In use** — issued and currently being used.
- **To label** — used but retained on the register; it still needs a physical
  label or tag.

When a used item should leave the register instead, use **Delete item** in the
same dialog. Deleting removes the row, its attachment and its movement history.
Changing the quantity through the Edit form is also written to the ledger as
“Edited in the register”.

### Serial numbers

Each row can carry one optional serial number. A serial belongs to one physical
unit, so a serialized row always holds quantity 1; bulk stock stays on quantity
rows without a serial. The serial is unique across the register and is shown
under the item name, searchable, and included in the movement history.

Transfers move a serialized row to the other room instead of creating a new
line, so its serial and its history stay together. Stock movements on a
serialized row only allow quantity 0 or 1.

### Movement ledger

The home dashboard shows the five most recent movements to everyone, while
**View all movements** opens `movements.php` and needs an admin sign-in. That
page lists every entry twenty at a time with Previous/Next paging. The per-item
history in the Stock dialog is admin-only too; guest requests to the API can
only read the newest handful of movements and never include the notes.

### Demo movements

For a local demonstration, `tools/seed-movements.php` inserts paired demo
movements for the first few items (quantities stay unchanged). It asks for
confirmation and runs from the command line only:

```
C:\xampp\php\php.exe tools\seed-movements.php
```

Type `seed` at the prompt. The tool is excluded from FTP deploys, so it only
runs where you invoke it — use a test database rather than live data.

## Attachments

Each item can carry one optional attachment (photo or PDF). The file is optional
when the item is added and can be attached, replaced or removed later from the
Edit form.

- Accepted types: JPG, PNG, WEBP, GIF and PDF, up to 4 MB.
- Sign-in is required to upload, because attachments are write operations.
- Files are stored in `uploads/` with random names; the database keeps the
  display name and MIME type. `uploads/` is git-ignored and excluded from the
  FTP deploy, so deployed updates never delete uploaded files.
- Uploading requires the web server to be able to write to `uploads/`; the
  directory and a deny-script `.htaccess` are created on the first upload.

## Deploy to shared hosting

GitHub Pages cannot run PHP or MySQL, so the live site needs a PHP host
(InfinityFree, AwardSpace, or any shared host with PHP 8.1+ and MySQL).

1. Create the database and a database user in the hosting control panel.
2. Upload `config.local.php` (copied from `config.local.example.php`, database
   details plus `$adminPasswordHash`) to the web root once, using the host's
   File Manager or FTP.
3. In the GitHub repository, add these secrets under **Settings → Secrets and
   variables → Actions**:
   - `FTP_SERVER` — FTP host from the hosting panel
   - `FTP_USERNAME` — FTP username
   - `FTP_PASSWORD` — FTP password

   Optionally set a repository variable `FTP_SERVER_DIR` for the web root
   (`/htdocs/` on InfinityFree, `./` on AwardSpace). The workflow defaults to
   `/htdocs/`.
4. Push to `main`. `.github/workflows/deploy.yml` lints every PHP file and syncs
   the project over FTP. `config.local.php` is excluded, so the copy on the
   server is never uploaded over or deleted.
5. Seed the starter items once, either by signing in as admin and opening
   `install.php`, or from a terminal with `php install.php`.

For the office Ubuntu server (LAN access plus Tailscale for the maintainer),
follow `docs/runbook.md` instead — it covers packages, permissions, firewall,
backups and handover.

## How it works

- `index.php` — home page with the register dashboard (totals, status breakdown, room totals and recent movements).
- `warehouse.php`, `training-room.php` — the room pages.
- `movements.php` — the full movement ledger, 20 entries per page (admin session required).
- `partials/header.php` — the shared document head and top bar every page includes.
- `app.js` — the register table, 2D plan, 3D model, add/edit form and admin sign-in.
- `api/items.php` — JSON API: `GET` lists items (public), `POST` adds one, `PUT ?id=` updates one, `DELETE ?id=` removes one (all writes need an admin session).
- `api/movements.php` — stock movement history (the recent list is public; the ledger and per-item history need an admin session).
- `api/transfer.php` — move stock to the other room (admin session required).
- `api/attachment.php` — optional item attachment upload (admin session required).
- `api/session.php` — admin sign-in state and passcode check.
- `install.php` — one-time database seed.
- `lib/items.php` — validation and SQL helpers.
- `lib/movements.php` — movement ledger and item statuses.
- `lib/auth.php`, `lib/http.php` — session auth and JSON request/response helpers.
- `lib/uploads.php` — attachment storage, type/size checks and cleanup.

Pages are served without the `.php` suffix (`/`, `/warehouse`,
`/training-room`, `/movements`, `/install`). `.htaccess` redirects any request
that still carries `.php` and rewrites the clean paths to the matching file.
The `api/*.php` endpoints keep the suffix on purpose because the browser calls
them with `fetch()`. PHP's built-in server ignores `.htaccess`, so for that
preview run `php -S 127.0.0.1:8766 router.php` from this folder and
`router.php` applies the same rules.

Items added through any room page are written to MySQL via `api/items.php`, so
every browser sees the same register. Opened straight from disk (`file://`),
the pages still work, but additions stay in that browser's localStorage.

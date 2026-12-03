# DKIM House Inventory — on-prem server runbook

Draft for the office Ubuntu box. The hardware, location and owner are still to
be agreed with the HC supervisor; everything below assumes that decision is
made and the box exists.

## 1. Decisions to record before setup

Fill this in during the box discussion and keep it with the handover pack.

| Item | Value |
|---|---|
| Server hardware / serial | _TBD_ |
| Physical location (locked?) | _TBD_ |
| LAN IP (reserved DHCP or static) | _TBD_ |
| Tailscale machine name / tailnet owner | _TBD (company-controlled account)_ |
| Backup disk location | _TBD_ |
| Maintainer after the internship | _TBD_ (agreed with HC supervisor) |
| UPS / auto-restart on power loss | _TBD_ |

Access model (decided 2026-12-03): **LAN by default, Tailscale for the
maintainer when off-site. No public port forwarding and no internet-facing
hosting.**

## 2. Install the stack

Ubuntu Server LTS, then:

```bash
sudo apt update
sudo apt install apache2 libapache2-mod-php php-mysql mariadb-server
```

PHP settings in `/etc/php/*/apache2/php.ini` (the app accepts attachments up
to 4 MB; Ubuntu defaults to 2 MB):

```ini
upload_max_filesize = 6M
post_max_size = 8M
date.timezone = Asia/Kuala_Lumpur
expose_php = Off
```

```bash
sudo systemctl restart apache2
```

## 3. Create the database

```bash
sudo mariadb
```

```sql
CREATE DATABASE inventory_management
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'inventory_app'@'localhost' IDENTIFIED BY 'change-me';
GRANT ALL PRIVILEGES ON inventory_management.* TO 'inventory_app'@'localhost';
FLUSH PRIVILEGES;
```

## 4. Deploy the app

Use a path without spaces (`/var/www/dkim-inventory`). The app files stay
read-only for Apache; only `uploads/` is writable.

```bash
sudo mkdir -p /var/www/dkim-inventory
sudo chown "$USER":www-data /var/www/dkim-inventory
git clone <repo-url> /var/www/dkim-inventory
cd /var/www/dkim-inventory

sudo -u www-data php -r 'echo password_hash("choose-a-passcode", PASSWORD_DEFAULT), "\n";'
sudo cp config.local.example.php config.local.php
sudo nano config.local.php    # host/user/pass/dbname + $adminPasswordHash
sudo chown root:www-data config.local.php
sudo chmod 640 config.local.php

sudo mkdir -p uploads
sudo chown www-data:www-data uploads
sudo chmod 775 uploads

php install.php               # seeds the starter items once
```

## 5. Apache site

`/etc/apache2/sites-available/dkim-inventory.conf`:

```apache
<VirtualHost *:80>
    ServerName dkim-inventory.local
    DocumentRoot /var/www/dkim-inventory

    <Directory /var/www/dkim-inventory>
        Options -Indexes +FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>

    ErrorLog ${APACHE_LOG_DIR}/dkim-inventory-error.log
    CustomLog ${APACHE_LOG_DIR}/dkim-inventory-access.log combined
</VirtualHost>
```

```bash
sudo a2ensite dkim-inventory
sudo a2dissite 000-default
sudo apache2ctl configtest && sudo systemctl reload apache2
```

The repository `.htaccess` blocks dotfiles, `*.sql`, `*.md` and directory
listing. If the host ever rejects `Options` in `.htaccess` (a 500 after
deploy), remove that line — the other rules still apply.

## 6. Network access

**LAN:** reserve the box's IP in the router (or set a static IP), then staff
use `http://<lan-ip>/`.

**Tailscale (maintainer only):**

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status            # note the MagicDNS name
```

Use a **company-controlled** Tailscale account, not a personal one — otherwise
remote access disappears when the intern leaves.

**Firewall:**

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from 192.168.0.0/16 to any port 80 proto tcp
sudo ufw allow from 192.168.0.0/16 to any port 22 proto tcp
sudo ufw allow in on tailscale0
sudo ufw enable
```

Do **not** forward ports on the office router. Optional browser padlock on the
tailnet: `sudo tailscale serve --bg 80`.

## 7. Deploying updates

Option A — pull over Tailscale:

```bash
ssh <user>@<tailscale-name>
cd /var/www/dkim-inventory
git pull
```

Option B — keep GitHub Actions and switch the workflow from FTP to SFTP
(`protocol: sftp`, `port: 22`) against the Tailscale name.

Neither option touches `config.local.php` or `uploads/`.

## 8. Backups

```bash
chmod +x /var/www/dkim-inventory/scripts/backup-db.sh
sudo crontab -e
```

```cron
15 2 * * * /var/www/dkim-inventory/scripts/backup-db.sh >> /var/log/dkim-backup.log 2>&1
```

Monthly: copy the newest `database-*.sql.gz` and `uploads-*.tar.gz` off the
box (USB disk in the office safe, or an external drive).

**Restore test (do this before the March demo, and yearly after):**

```bash
gunzip -c /var/backups/dkim-inventory/database-<stamp>.sql.gz \
    | mariadb --user=inventory_app --password inventory_management
tar -xzf /var/backups/dkim-inventory/uploads-<stamp>.tar.gz \
    -C /var/www/dkim-inventory
```

## 9. Updates and monitoring

```bash
sudo apt install unattended-upgrades    # security patches automatically
sudo apt update && sudo apt upgrade     # monthly maintenance window
df -h                                   # check disk space
tail -n 50 /var/log/apache2/dkim-inventory-error.log
```

Health check from cron (logs to syslog on failure):

```cron
*/30 * * * * curl -fsS -m 10 http://127.0.0.1/api/items.php >/dev/null || logger -t dkim-inventory "health check failed"
```

## 10. Troubleshooting

| Symptom | Check |
|---|---|
| 500 on every page | `tail /var/log/apache2/dkim-inventory-error.log`; usually `config.local.php` unreadable by `www-data` |
| "Database does not exist" | Create the DB in MariaDB (section 3); the app cannot `CREATE DATABASE` as an unprivileged user |
| Writes rejected with 401 | Sign in as admin; confirm `$adminPasswordHash` exists in the server-side `config.local.php` |
| Attachment upload fails | `upload_max_filesize` / `post_max_size`; `uploads/` must be owned by `www-data` |
| Site unreachable from LAN | Apache running? Reserved IP correct? `ufw status` allows the LAN subnet? |
| Tailscale unreachable | `sudo tailscale status`; tailnet account still active; `ufw allow in on tailscale0` |
| After a power cut | BIOS "restore on AC power loss" enabled? services enabled at boot? |
| Disk full | `df -h`; old backups in `/var/backups/dkim-inventory` rotate at 14 days |

## 11. Handover checklist

- [ ] Tailscale tailnet on a company account; maintainer invited as admin
- [ ] This runbook updated with the real hostname, IP and names
- [ ] DB and admin passcodes stored in the office password manager
- [ ] Backup cron running; one successful restore test recorded
- [ ] Named maintainer agreed with HC supervisor, and OS-patch cadence set
- [ ] GitHub repo ownership transferred or shared with the company account

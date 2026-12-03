<?php
declare(strict_types=1);

/**
 * Admin session helpers.
 *
 * Reading the register stays public. Adding, editing and deleting need an
 * admin session. The passcode hash is configured in config.local.php:
 *
 *   $adminPasswordHash = password_hash('your passcode', PASSWORD_DEFAULT);
 *
 * With no hash configured, every write stays disabled.
 */

const ADMIN_SESSION_KEY = 'dkim_admin';
const ADMIN_ATTEMPTS_KEY = 'dkim_admin_attempts';
const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_LOCKOUT_SECONDS = 300;

/** Start the admin session once per request. */
function auth_start(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_name('dkim_admin_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax',
    ]);
    session_start();
}

/** The configured passcode hash, or null when write access is not set up. */
function admin_password_hash(): ?string
{
    $hash = $GLOBALS['adminPasswordHash'] ?? '';

    return is_string($hash) && $hash !== '' ? $hash : null;
}

function admin_configured(): bool
{
    return admin_password_hash() !== null;
}

function is_admin(): bool
{
    auth_start();

    return ($_SESSION[ADMIN_SESSION_KEY] ?? false) === true;
}

/**
 * Try one passcode. Returns ok, bad, locked or not-configured.
 * Misses are counted per session; five misses lock the form for five minutes.
 */
function admin_login(string $password): string
{
    auth_start();

    $hash = admin_password_hash();
    if ($hash === null) {
        return 'not-configured';
    }

    $attempts = $_SESSION[ADMIN_ATTEMPTS_KEY] ?? null;
    if (!is_array($attempts)) {
        $attempts = ['count' => 0, 'time' => 0];
    }

    $count = (int) ($attempts['count'] ?? 0);
    $last = (int) ($attempts['time'] ?? 0);
    if ($count >= ADMIN_MAX_ATTEMPTS && (time() - $last) < ADMIN_LOCKOUT_SECONDS) {
        return 'locked';
    }

    if (!password_verify($password, $hash)) {
        $_SESSION[ADMIN_ATTEMPTS_KEY] = ['count' => $count + 1, 'time' => time()];

        return 'bad';
    }

    session_regenerate_id(true);
    $_SESSION[ADMIN_SESSION_KEY] = true;
    unset($_SESSION[ADMIN_ATTEMPTS_KEY]);

    return 'ok';
}

function admin_logout(): void
{
    auth_start();
    unset($_SESSION[ADMIN_SESSION_KEY]);
    session_regenerate_id(true);
}

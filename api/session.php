<?php
declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../lib/auth.php';
require_once __DIR__ . '/../lib/http.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($method === 'GET') {
        send_json(200, [
            'authenticated' => is_admin(),
            'configured' => admin_configured(),
        ]);
    }

    if ($method === 'POST') {
        $raw = read_json_body();
        $password = is_array($raw) && is_string($raw['password'] ?? null) ? $raw['password'] : '';
        if ($password === '') {
            send_json(400, ['error' => 'Enter the admin passcode.']);
        }

        $result = admin_login($password);

        if ($result === 'ok') {
            send_json(200, ['authenticated' => true]);
        }
        if ($result === 'locked') {
            send_json(429, ['error' => 'Too many attempts. Wait five minutes and try again.']);
        }
        if ($result === 'not-configured') {
            send_json(503, ['error' => 'No admin passcode is configured on the server.']);
        }

        usleep(400000);
        send_json(401, ['error' => 'Wrong passcode.']);
    }

    if ($method === 'DELETE') {
        admin_logout();
        send_json(200, ['authenticated' => false]);
    }

    send_json(405, ['error' => 'Only GET, POST and DELETE are supported.']);
} catch (Throwable $e) {
    error_log('Inventory session: ' . $e->getMessage());
    send_json(500, ['error' => 'Server error.']);
}

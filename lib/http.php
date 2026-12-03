<?php
declare(strict_types=1);

/** Send one JSON response and stop. */
function send_json(int $status, $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Read and decode a JSON request body, or null when it is missing, too large or invalid. */
function read_json_body(): ?array
{
    $body = file_get_contents('php://input');
    if ($body === false || $body === '' || strlen($body) > 100 * 1024) {
        return null;
    }

    $raw = json_decode($body, true);

    return is_array($raw) ? $raw : null;
}

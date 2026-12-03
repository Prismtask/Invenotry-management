<?php
declare(strict_types=1);

/**
 * Optional item attachments: photos or PDFs kept under uploads/.
 * Files get random names and only allow-listed file types are accepted.
 */

const ATTACHMENT_MAX_BYTES = 4 * 1024 * 1024;
const ATTACHMENT_ALLOWED = [
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png' => 'image/png',
    'webp' => 'image/webp',
    'gif' => 'image/gif',
    'pdf' => 'application/pdf',
];
const ATTACHMENT_PATH_PATTERN = '#^uploads/[a-f0-9]{16}\.(?:jpg|jpeg|png|webp|gif|pdf)$#';

function attachments_dir(): string
{
    return dirname(__DIR__) . '/uploads';
}

/** Create uploads/ and keep a deny-script .htaccess inside it. */
function ensure_attachments_dir(): string
{
    $dir = attachments_dir();
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }

    $htaccess = $dir . '/.htaccess';
    if (is_dir($dir) && !is_file($htaccess)) {
        @file_put_contents(
            $htaccess,
            "Options -Indexes\n<FilesMatch \"\\.(?i:php|phtml|phar|pl|py|cgi|sh)$\">\n    Require all denied\n</FilesMatch>\n"
        );
    }

    return $dir;
}

/**
 * Move one uploaded file into uploads/. Returns the attachment descriptor, or
 * null when the file is missing, too large or not an allowed type.
 */
function store_attachment(array $file): ?array
{
    $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
    $size = (int) ($file['size'] ?? 0);
    $tmp = (string) ($file['tmp_name'] ?? '');
    $original = (string) ($file['name'] ?? 'attachment');

    if ($error !== UPLOAD_ERR_OK || $size <= 0 || $size > ATTACHMENT_MAX_BYTES || $tmp === '') {
        return null;
    }
    if (!is_uploaded_file($tmp)) {
        return null;
    }

    $extension = strtolower(pathinfo($original, PATHINFO_EXTENSION));
    if ($extension === 'jpeg') {
        $extension = 'jpg';
    }
    $expected = ATTACHMENT_ALLOWED[$extension] ?? null;
    if ($expected === null) {
        return null;
    }

    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp);
    if (!is_string($mime) || $mime !== $expected) {
        return null;
    }

    $dir = ensure_attachments_dir();
    if (!is_dir($dir) || !is_writable($dir)) {
        return null;
    }

    $stored = bin2hex(random_bytes(8)) . '.' . $extension;
    if (!move_uploaded_file($tmp, $dir . '/' . $stored)) {
        return null;
    }

    $base = basename(str_replace('\\', '/', $original));
    $name = trim((string) preg_replace('/[\x00-\x1F\x7F]/', '', $base));

    return [
        'path' => 'uploads/' . $stored,
        'name' => substr($name !== '' ? $name : 'attachment', 0, 120),
        'type' => $mime,
    ];
}

/** Delete a stored attachment, but only a path that matches our own naming. */
function delete_attachment(?string $path): void
{
    if ($path === null || !preg_match(ATTACHMENT_PATH_PATTERN, $path)) {
        return;
    }

    $file = dirname(__DIR__) . '/' . $path;
    if (is_file($file)) {
        @unlink($file);
    }
}

<?php
/**
 * Router for PHP's built-in server (Apache ignores this file and uses
 * .htaccess instead). Start the preview from this folder with:
 *
 *   php -S 127.0.0.1:8766 router.php
 *
 * It mirrors the .htaccess rules: *.php URLs redirect once to their clean
 * form and /warehouse, /training-room, /movements … load the matching page.
 */

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$root = __DIR__;

// Only act under the built-in server; the API keeps its .php URLs.
if (PHP_SAPI !== 'cli-server' || $path === '/router.php' || strpos($path, '/api/') === 0) {
    return false;
}

$query = isset($_SERVER['QUERY_STRING']) && $_SERVER['QUERY_STRING'] !== ''
    ? '?' . $_SERVER['QUERY_STRING']
    : '';

// /index.php (in any folder) → the folder itself.
if (preg_match('#^/(.*/)?index\.php$#', $path)) {
    header('Location: ' . substr($path, 0, -strlen('index.php')) . $query, true, 301);
    exit;
}

// Any other *.php request → the same path without .php (query kept).
if (preg_match('#^(.+)\.php$#', $path, $match)) {
    header('Location: ' . $match[1] . $query, true, 301);
    exit;
}

// Serve /warehouse, /training-room, /movements … from the matching file.
$file = $root . $path;
if ($path !== '/' && !file_exists($file) && is_file($file . '.php')) {
    require $file . '.php';
    return true;
}

return false;

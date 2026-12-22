<?php

// Clean desktop router for PHP's built-in server.
// Intentionally avoids writing to php://stdout so GUI-spawned php.exe
// never crashes with broken-pipe errors when no console is attached.

$publicPath = __DIR__ . DIRECTORY_SEPARATOR . 'public';
$rawUri = $_SERVER['REQUEST_URI'] ?? '/';
$uri = urldecode(parse_url($rawUri, PHP_URL_PATH) ?: '/');

if ($uri !== '/' && !str_contains($uri, "\0")) {
    $candidate = realpath($publicPath . $uri);
    $realPublic = realpath($publicPath);
    if ($candidate !== false && $realPublic !== false && str_starts_with($candidate, $realPublic) && is_file($candidate)) {
        return false;
    }
}

$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['SCRIPT_FILENAME'] = $publicPath . DIRECTORY_SEPARATOR . 'index.php';

chdir($publicPath);
require $publicPath . DIRECTORY_SEPARATOR . 'index.php';

<?php

// Clean desktop router for PHP's built-in server.
// Intentionally avoids writing to php://stdout so GUI-spawned php.exe
// never crashes with broken-pipe errors when no console is attached.

$publicPath = __DIR__ . DIRECTORY_SEPARATOR . 'public';
$rawUri = $_SERVER['REQUEST_URI'] ?? '/';
$uri = urldecode(parse_url($rawUri, PHP_URL_PATH) ?: '/');

if ($uri !== '/' && !str_contains($uri, "\0")) {
    // Serve uploaded product images from %LOCALAPPDATA%\POSMini\storage\app\public on desktop installs
    if (str_starts_with($uri, '/storage/')) {
        $storageRoot = getenv('LARAVEL_STORAGE_PATH');
        if ($storageRoot) {
            $rel = substr($uri, strlen('/storage/'));
            $storagePublic = realpath($storageRoot . DIRECTORY_SEPARATOR . 'app' . DIRECTORY_SEPARATOR . 'public');
            $storageCandidate = $storagePublic !== false ? realpath($storagePublic . DIRECTORY_SEPARATOR . $rel) : false;
            if ($storageCandidate !== false && str_starts_with($storageCandidate, $storagePublic) && is_file($storageCandidate)) {
                $ext = strtolower(pathinfo($storageCandidate, PATHINFO_EXTENSION));
                $mimeMap = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif', 'svg' => 'image/svg+xml'];
                header('Content-Type: ' . ($mimeMap[$ext] ?? 'application/octet-stream'));
                readfile($storageCandidate);
                return true;
            }
        }
    }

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

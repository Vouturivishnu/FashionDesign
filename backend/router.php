<?php
declare(strict_types=1);

$uriPath = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';

// Serve uploaded images cleanly from backend/uploads/
if (str_starts_with($uriPath, '/uploads/')) {
    $rel = str_replace(['..', '\\'], ['', '/'], substr($uriPath, strlen('/uploads/')));
    $file = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . $rel;
    if (is_file($file)) {
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
        $mime = match ($ext) {
            'png' => 'image/png',
            'jpg', 'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            default => 'application/octet-stream',
        };
        header('Access-Control-Allow-Origin: *');
        header('Content-Type: ' . $mime);
        readfile($file);
        return true;
    }
    http_response_code(404);
    echo 'Upload not found';
    return true;
}

// Serve shared static catalog assets from web_frontend/public for Android/Web clients
if ($uriPath !== '/' && !str_starts_with($uriPath, '/api')) {
    $relPub = ltrim(str_replace(['..', '\\'], ['', '/'], $uriPath), '/');
    $pubFile = __DIR__ . DIRECTORY_SEPARATOR . '..' . DIRECTORY_SEPARATOR . 'web_frontend' . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . $relPub;
    if (is_file($pubFile)) {
        $ext = strtolower(pathinfo($pubFile, PATHINFO_EXTENSION));
        $mime = match ($ext) {
            'png' => 'image/png',
            'jpg', 'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            'glb' => 'model/gltf-binary',
            'json' => 'application/json',
            default => 'application/octet-stream',
        };
        header('Access-Control-Allow-Origin: *');
        header('Content-Type: ' . $mime);
        readfile($pubFile);
        return true;
    }
}

require __DIR__ . '/public/index.php';
return true;

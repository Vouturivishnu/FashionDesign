<?php
declare(strict_types=1);

function loadEnvFile(string $envPath): array {
    $vars = [];
    if (!is_file($envPath)) {
        return $vars;
    }
    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!$lines) {
        return $vars;
    }
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $pos = strpos($trimmed, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $pos));
        $val = trim(substr($trimmed, $pos + 1));
        if ((str_starts_with($val, '"') && str_ends_with($val, '"')) ||
            (str_starts_with($val, "'") && str_ends_with($val, "'"))) {
            $val = substr($val, 1, -1);
        }
        $vars[$key] = $val;
    }
    return $vars;
}

$envVars = loadEnvFile(__DIR__ . '/../.env');
$envGet = static function (string $key, string $default = '') use ($envVars): string {
    $v = getenv($key);
    if ($v !== false && $v !== '') {
        return (string)$v;
    }
    return $envVars[$key] ?? $default;
};

return [
    'db_driver' => strtolower($envGet('DB_DRIVER', 'mysql')), // 'mysql' or 'sqlite'
    'db_host' => $envGet('DB_HOST', '127.0.0.1'),
    'db_port' => $envGet('DB_PORT', '3306'),
    'db_name' => $envGet('DB_NAME', 'atelier_3d_cad'),
    'db_user' => $envGet('DB_USER', 'root'),
    'db_pass' => $envGet('DB_PASS', ''),
    'sqlite_path' => $envGet('SQLITE_PATH', __DIR__ . '/../database/atelier.sqlite'),
    'upload_dir' => __DIR__ . '/../uploads',
    'app_secret' => $envGet('APP_SECRET', 'atelier_3d_cad_dev_secret_change_in_prod'),
    'google_client_id' => $envGet('GOOGLE_CLIENT_ID', ''),
    'vton_gpu_url' => $envGet('VTON_GPU_URL', ''),
];

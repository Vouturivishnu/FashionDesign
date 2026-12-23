<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/helpers.php';

$cfg = require __DIR__ . '/../config/config.php';

sendCorsHeaders();
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

try {
    [$pdo, $activeDriver] = createPdoConnection($cfg);
} catch (Throwable $e) {
    jsonResponse(['ok' => false, 'error' => 'Database connection failed: ' . $e->getMessage()], 500);
}

$method = $_SERVER['REQUEST_METHOD'];
$uriPath = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
$authUser = getRequestUser($cfg['app_secret']);
$userId = $authUser['uid'] ?? null;

// Support deployment in a subfolder (e.g. /NewFashion/backend/public/api/...)
$apiPos = strpos($uriPath, '/api');
$route = $apiPos !== false ? substr($uriPath, $apiPos) : $uriPath;
$route = rtrim($route, '/') ?: '/';

// ============================================================
// HEALTH & STATUS
// ============================================================
if ($method === 'GET' && $route === '/api/status') {
    jsonResponse([
        'ok' => true,
        'backend' => 'php-sql',
        'db_driver' => $activeDriver,
        'store_mode' => $activeDriver,
        'ready_for_inference' => !empty($cfg['vton_gpu_url']),
        'device' => !empty($cfg['vton_gpu_url']) ? 'GPU VTON + PHP/SQL' : 'PHP + SQL Backend + Client Pose-Warp',
        'timestamp' => gmdate('c'),
    ]);
}

// ============================================================
// CUSTOMER AUTHENTICATION (/api/auth/*)
// ============================================================
if ($method === 'POST' && $route === '/api/auth/signup') {
    $body = readJsonBody();
    $name = trim((string)($body['name'] ?? ''));
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $phone = trim((string)($body['phone'] ?? ''));
    $password = (string)($body['password'] ?? '');

    if ($name === '' || $email === '' || strlen($password) < 6) {
        jsonResponse(['ok' => false, 'error' => 'Name, valid email, and password (min 6 chars) are required.'], 400);
    }

    $chk = $pdo->prepare('SELECT uid FROM users WHERE email = :email LIMIT 1');
    $chk->execute([':email' => $email]);
    if ($chk->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'An account with this email already exists. Switch to Sign In.'], 409);
    }

    $uid = 'usr_' . round(microtime(true) * 1000);
    $stmt = $pdo->prepare(
        'INSERT INTO users (uid, name, email, phone, password_hash, auth_provider, role)
         VALUES (:uid, :name, :email, :phone, :hash, :provider, :role)'
    );
    $stmt->execute([
        ':uid' => $uid,
        ':name' => $name,
        ':email' => $email,
        ':phone' => $phone,
        ':hash' => password_hash($password, PASSWORD_BCRYPT),
        ':provider' => 'local',
        ':role' => 'designer',
    ]);

    $user = ['uid' => $uid, 'name' => $name, 'email' => $email, 'phone' => $phone];
    $token = createAuthToken(['uid' => $uid, 'email' => $email, 'role' => 'designer'], $cfg['app_secret']);
    jsonResponse(['ok' => true, 'user' => $user, 'token' => $token]);
}

if ($method === 'POST' && $route === '/api/auth/login') {
    $body = readJsonBody();
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $phone = trim((string)($body['phone'] ?? ''));
    $password = (string)($body['password'] ?? '');

    if ($email === '' || $password === '') {
        jsonResponse(['ok' => false, 'error' => 'Email and password are required.'], 400);
    }

    $stmt = $pdo->prepare('SELECT uid, name, email, phone, password_hash FROM users WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $email]);
    $existing = $stmt->fetch();

    if ($existing) {
        if (!password_verify($password, $existing['password_hash'])) {
            jsonResponse(['ok' => false, 'error' => 'Incorrect password for this account.'], 401);
        }
        if ($phone !== '' && $phone !== $existing['phone']) {
            $upd = $pdo->prepare('UPDATE users SET phone = :phone WHERE uid = :uid');
            $upd->execute([':phone' => $phone, ':uid' => $existing['uid']]);
            $existing['phone'] = $phone;
        }
        $user = [
            'uid' => $existing['uid'],
            'name' => $existing['name'],
            'email' => $existing['email'],
            'phone' => $existing['phone'],
        ];
        $token = createAuthToken(['uid' => $existing['uid'], 'email' => $existing['email'], 'role' => 'designer'], $cfg['app_secret']);
        jsonResponse(['ok' => true, 'user' => $user, 'token' => $token]);
    }

    // Auto-create first-time sign-in matching existing studio UX
    $fallbackName = ucwords(str_replace(['.', '_', '-'], ' ', explode('@', $email)[0] ?: 'Designer'));
    $uid = 'usr_' . round(microtime(true) * 1000);
    $ins = $pdo->prepare(
        'INSERT INTO users (uid, name, email, phone, password_hash, auth_provider, role)
         VALUES (:uid, :name, :email, :phone, :hash, :provider, :role)'
    );
    $ins->execute([
        ':uid' => $uid,
        ':name' => $fallbackName,
        ':email' => $email,
        ':phone' => $phone,
        ':hash' => password_hash($password, PASSWORD_BCRYPT),
        ':provider' => 'local',
        ':role' => 'designer',
    ]);
    $user = ['uid' => $uid, 'name' => $fallbackName, 'email' => $email, 'phone' => $phone];
    $token = createAuthToken(['uid' => $uid, 'email' => $email, 'role' => 'designer'], $cfg['app_secret']);
    jsonResponse(['ok' => true, 'user' => $user, 'token' => $token]);
}

if ($method === 'POST' && $route === '/api/auth/google') {
    $body = readJsonBody();
    $credential = trim((string)($body['credential'] ?? ''));
    if ($credential === '' || $cfg['google_client_id'] === '') {
        jsonResponse([
            'ok' => false,
            'error' => 'Google OAuth requires GOOGLE_CLIENT_ID in backend/.env and VITE_GOOGLE_CLIENT_ID in web_frontend/.env.',
        ], 501);
    }

    $verifyUrl = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($credential);
    $rawInfo = @file_get_contents($verifyUrl);
    $info = $rawInfo ? json_decode($rawInfo, true) : null;
    if (!is_array($info) || empty($info['email']) || ($info['aud'] ?? '') !== $cfg['google_client_id']) {
        jsonResponse(['ok' => false, 'error' => 'Invalid Google ID token.'], 401);
    }

    $email = strtolower(trim((string)$info['email']));
    $name = trim((string)($info['name'] ?? explode('@', $email)[0]));
    $photo = trim((string)($info['picture'] ?? ''));

    $stmt = $pdo->prepare('SELECT uid, name, email, phone FROM users WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $email]);
    $existing = $stmt->fetch();

    if ($existing) {
        $uid = $existing['uid'];
        $phone = $existing['phone'];
        $name = $existing['name'] ?: $name;
    } else {
        $uid = 'usr_g_' . round(microtime(true) * 1000);
        $phone = '';
        $ins = $pdo->prepare(
            'INSERT INTO users (uid, name, email, phone, password_hash, auth_provider, photo_url, role)
             VALUES (:uid, :name, :email, :phone, :hash, :provider, :photo, :role)'
        );
        $ins->execute([
            ':uid' => $uid,
            ':name' => $name,
            ':email' => $email,
            ':phone' => '',
            ':hash' => password_hash(bin2hex(random_bytes(16)), PASSWORD_BCRYPT),
            ':provider' => 'google',
            ':photo' => $photo,
            ':role' => 'designer',
        ]);
    }

    $user = ['uid' => $uid, 'name' => $name, 'email' => $email, 'phone' => $phone, 'photoURL' => $photo];
    $token = createAuthToken(['uid' => $uid, 'email' => $email, 'role' => 'designer'], $cfg['app_secret']);
    jsonResponse(['ok' => true, 'user' => $user, 'token' => $token]);
}

// ============================================================
// VTON DATA, UPLOADS & COLOUR ADVICE
// ============================================================
if ($method === 'GET' && $route === '/api/data') {
    if ($userId) {
        $stmt = $pdo->prepare('SELECT * FROM vton_items WHERE user_id = :uid ORDER BY created_at_ms DESC LIMIT 40');
        $stmt->execute([':uid' => $userId]);
    } else {
        $stmt = $pdo->query('SELECT * FROM vton_items ORDER BY created_at_ms DESC LIMIT 40');
    }
    $rows = $stmt->fetchAll();
    $uploads = [];
    $outputs = [];
    foreach ($rows as $r) {
        $item = [
            'id' => $r['id'],
            'name' => $r['name'],
            'url' => $r['url'],
            'role' => $r['role'],
            'kind' => $r['kind'],
            'category' => $r['category'],
            'transparent' => (bool)$r['transparent'],
            'width' => (int)$r['width'],
            'height' => (int)$r['height'],
        ];
        if ($r['kind'] === 'output') {
            $outputs[] = $item;
        } else {
            $uploads[] = $item;
        }
    }
    jsonResponse([
        'ok' => true,
        'examples' => getExampleVtonItems(),
        'uploads' => $uploads,
        'outputs' => $outputs,
    ]);
}

if ($method === 'POST' && $route === '/api/upload') {
    $body = readJsonBody();
    $dataUrl = (string)($body['data_url'] ?? '');
    if ($dataUrl === '') {
        jsonResponse(['ok' => false, 'error' => 'Missing data_url payload.'], 400);
    }
    $kind = (string)($body['kind'] ?? 'garment');
    $id = 'sql_' . $kind . '_' . round(microtime(true) * 1000);
    $savedUrl = saveDataUrlImage($dataUrl, $cfg['upload_dir'], 'vton', $id) ?? $dataUrl;
    $item = [
        'id' => $id,
        'name' => (string)($body['filename'] ?? ($kind . '_' . time() . '.png')),
        'url' => $savedUrl,
        'role' => $kind,
        'kind' => $kind,
        'category' => (string)($body['category'] ?? ($kind === 'garment' ? 'tops' : '')),
        'transparent' => !empty($body['transparent']),
        'width' => (int)($body['width'] ?? 768),
        'height' => (int)($body['height'] ?? 960),
    ];
    $stmt = $pdo->prepare(
        'INSERT INTO vton_items (id, user_id, name, url, role, kind, category, transparent, width, height, created_at_ms)
         VALUES (:id, :uid, :name, :url, :role, :kind, :cat, :trans, :w, :h, :ms)'
    );
    $stmt->execute([
        ':id' => $item['id'],
        ':uid' => $userId ?: 'local',
        ':name' => $item['name'],
        ':url' => $item['url'],
        ':role' => $item['role'],
        ':kind' => $item['kind'],
        ':cat' => $item['category'],
        ':trans' => $item['transparent'] ? 1 : 0,
        ':w' => $item['width'],
        ':h' => $item['height'],
        ':ms' => (int)round(microtime(true) * 1000),
    ]);
    jsonResponse(['ok' => true, 'item' => $item]);
}

if ($method === 'POST' && $route === '/api/color-advice') {
    $body = readJsonBody();
    $analysis = analyzeSkinToneHex((string)($body['skin_hex'] ?? '#c68b67'));
    $id = 'col_' . round(microtime(true) * 1000);
    $stmt = $pdo->prepare(
        'INSERT INTO color_analyses (id, user_id, season, skin_hex, depth, undertone, contrast, ita_degrees, analysis_json, created_at_ms)
         VALUES (:id, :uid, :season, :hex, :depth, :undertone, :contrast, :ita, :json, :ms)'
    );
    $stmt->execute([
        ':id' => $id,
        ':uid' => $userId ?: 'local',
        ':season' => $analysis['season'],
        ':hex' => $analysis['skin_hex'],
        ':depth' => $analysis['depth'],
        ':undertone' => $analysis['undertone'],
        ':contrast' => $analysis['contrast'],
        ':ita' => $analysis['ita_degrees'],
        ':json' => json_encode($analysis),
        ':ms' => (int)round(microtime(true) * 1000),
    ]);
    jsonResponse(['ok' => true, 'analysis' => $analysis]);
}

// ============================================================
// 3D DESIGNS CRUD (/api/designs)
// ============================================================
if ($method === 'GET' && $route === '/api/designs') {
    if ($userId) {
        $stmt = $pdo->prepare('SELECT * FROM designs WHERE user_id = :uid ORDER BY updated_at_ms DESC LIMIT 100');
        $stmt->execute([':uid' => $userId]);
    } else {
        $stmt = $pdo->query('SELECT * FROM designs ORDER BY updated_at_ms DESC LIMIT 100');
    }
    $designs = array_map(static function (array $r): array {
        return [
            'id' => $r['id'],
            'userId' => $r['user_id'],
            'title' => $r['title'],
            'garment' => $r['garment'],
            'fabric' => $r['fabric'],
            'colors' => json_decode($r['colors_json'] ?: '{}', true),
            'layers' => json_decode($r['layers_json'] ?: '[]', true),
            'placement' => json_decode($r['placement_json'] ?: '{}', true),
            'thumb' => $r['thumb'],
            'updatedAt' => $r['updated_at'],
            'updatedAtMs' => (int)$r['updated_at_ms'],
        ];
    }, $stmt->fetchAll());
    jsonResponse(['ok' => true, 'designs' => $designs]);
}

if ($method === 'POST' && $route === '/api/designs') {
    $body = readJsonBody();
    $id = (string)($body['id'] ?? ('des_' . round(microtime(true) * 1000)));
    $uid = $userId ?: (string)($body['userId'] ?? 'local');
    $thumb = saveDataUrlImage($body['thumb'] ?? null, $cfg['upload_dir'], 'designs', $id) ?? ($body['thumb'] ?? '');
    $ms = (int)round(microtime(true) * 1000);
    $updatedAt = (string)($body['updatedAt'] ?? date('Y-m-d H:i:s'));

    $exists = $pdo->prepare('SELECT id FROM designs WHERE id = :id LIMIT 1');
    $exists->execute([':id' => $id]);
    if ($exists->fetch()) {
        $stmt = $pdo->prepare(
            'UPDATE designs SET user_id = :uid, title = :title, garment = :garment, fabric = :fabric,
             colors_json = :colors, layers_json = :layers, placement_json = :placement, thumb = :thumb,
             updated_at = :upat, updated_at_ms = :ms WHERE id = :id'
        );
    } else {
        $stmt = $pdo->prepare(
            'INSERT INTO designs (id, user_id, title, garment, fabric, colors_json, layers_json, placement_json, thumb, updated_at, updated_at_ms)
             VALUES (:id, :uid, :title, :garment, :fabric, :colors, :layers, :placement, :thumb, :upat, :ms)'
        );
    }
    $stmt->execute([
        ':id' => $id,
        ':uid' => $uid,
        ':title' => (string)($body['title'] ?? 'Untitled Garment'),
        ':garment' => (string)($body['garment'] ?? 'Polo Shirt'),
        ':fabric' => (string)($body['fabric'] ?? 'Pique Knit'),
        ':colors' => json_encode($body['colors'] ?? []),
        ':layers' => json_encode($body['layers'] ?? []),
        ':placement' => json_encode($body['placement'] ?? []),
        ':thumb' => $thumb,
        ':upat' => $updatedAt,
        ':ms' => $ms,
    ]);

    jsonResponse([
        'ok' => true,
        'design' => [
            'id' => $id,
            'userId' => $uid,
            'title' => (string)($body['title'] ?? 'Untitled Garment'),
            'garment' => (string)($body['garment'] ?? 'Polo Shirt'),
            'fabric' => (string)($body['fabric'] ?? 'Pique Knit'),
            'colors' => $body['colors'] ?? [],
            'layers' => $body['layers'] ?? [],
            'placement' => $body['placement'] ?? [],
            'thumb' => $thumb,
            'updatedAt' => $updatedAt,
            'updatedAtMs' => $ms,
        ],
    ]);
}

if ($method === 'PATCH' && preg_match('#^/api/designs/([^/]+)$#', $route, $m)) {
    $id = urldecode($m[1]);
    $body = readJsonBody();
    $title = trim((string)($body['title'] ?? ''));
    if ($title === '') {
        jsonResponse(['ok' => false, 'error' => 'Title is required.'], 400);
    }
    $ms = (int)round(microtime(true) * 1000);
    $updatedAt = date('Y-m-d H:i:s');
    if ($userId) {
        $stmt = $pdo->prepare('UPDATE designs SET title = :title, updated_at = :upat, updated_at_ms = :ms WHERE id = :id AND user_id = :uid');
        $stmt->execute([':title' => $title, ':upat' => $updatedAt, ':ms' => $ms, ':id' => $id, ':uid' => $userId]);
    } else {
        $stmt = $pdo->prepare('UPDATE designs SET title = :title, updated_at = :upat, updated_at_ms = :ms WHERE id = :id');
        $stmt->execute([':title' => $title, ':upat' => $updatedAt, ':ms' => $ms, ':id' => $id]);
    }
    jsonResponse(['ok' => true, 'design' => ['id' => $id, 'title' => $title, 'updatedAt' => $updatedAt]]);
}

if ($method === 'DELETE' && preg_match('#^/api/designs/([^/]+)$#', $route, $m)) {
    $id = urldecode($m[1]);
    if ($userId) {
        $stmt = $pdo->prepare('DELETE FROM designs WHERE id = :id AND user_id = :uid');
        $stmt->execute([':id' => $id, ':uid' => $userId]);
    } else {
        $stmt = $pdo->prepare('DELETE FROM designs WHERE id = :id');
        $stmt->execute([':id' => $id]);
    }
    jsonResponse(['ok' => true]);
}

// ============================================================
// TAILORS DIRECTORY (/api/tailors)
// ============================================================
if ($method === 'GET' && $route === '/api/tailors') {
    $rows = $pdo->query('SELECT * FROM tailors ORDER BY is_default ASC, created_at DESC')->fetchAll();
    $defaultTailors = [];
    $customTailors = [];
    foreach ($rows as $r) {
        $t = [
            'id' => $r['id'],
            'ownerId' => $r['owner_id'],
            'name' => $r['name'],
            'shop' => $r['shop'],
            'city' => $r['city'],
            'phone' => $r['phone'],
            'rating' => $r['rating'],
            'reviews' => (int)$r['reviews'],
            'category' => $r['category'],
            'specialties' => json_decode($r['specialties_json'] ?: '[]', true),
            'eta' => $r['eta'],
            'fee' => $r['fee'],
            'bio' => $r['bio'],
            'available' => (bool)$r['available'],
            'isDefault' => (bool)$r['is_default'],
            'isCustom' => (bool)$r['is_custom'],
        ];
        if ($t['isDefault'] || !$t['isCustom']) {
            $defaultTailors[] = $t;
        } elseif (!$userId || $t['ownerId'] === $userId) {
            $customTailors[] = $t;
        }
    }
    jsonResponse(['ok' => true, 'defaultTailors' => $defaultTailors, 'customTailors' => $customTailors]);
}

if ($method === 'POST' && $route === '/api/tailors') {
    $body = readJsonBody();
    $id = (string)($body['id'] ?? ('cust_' . round(microtime(true) * 1000)));
    $stmt = $pdo->prepare(
        'INSERT INTO tailors (id, owner_id, name, shop, city, phone, rating, reviews, category, specialties_json, eta, fee, bio, available, is_default, is_custom)
         VALUES (:id, :oid, :name, :shop, :city, :phone, :rating, 0, :cat, :spec, :eta, :fee, :bio, 1, 0, 1)'
    );
    $stmt->execute([
        ':id' => $id,
        ':oid' => $userId ?: 'local',
        ':name' => (string)($body['name'] ?? 'Personal Tailor'),
        ':shop' => (string)($body['shop'] ?? 'Independent Workshop'),
        ':city' => (string)($body['city'] ?? 'Local Studio'),
        ':phone' => (string)($body['phone'] ?? ''),
        ':rating' => (string)($body['rating'] ?? '5.0'),
        ':cat' => (string)($body['category'] ?? 'ALL'),
        ':spec' => json_encode($body['specialties'] ?? ['Personal Tailor', 'Custom Fit']),
        ':eta' => (string)($body['eta'] ?? 'Custom Schedule'),
        ':fee' => (string)($body['fee'] ?? 'Direct Quote'),
        ':bio' => (string)($body['bio'] ?? ''),
    ]);
    $body['id'] = $id;
    jsonResponse(['ok' => true, 'tailor' => $body]);
}

// ============================================================
// CUSTOMER ORDERS (/api/orders)
// ============================================================
$mapOrderRow = static function (array $r): array {
    $history = json_decode($r['status_history_json'] ?? '[]', true);
    if (!is_array($history) || count($history) === 0) {
        $history = [[
            'status' => $r['status'] ?: 'Sent to Tailor',
            'note' => 'Order dispatched to tailor',
            'by' => 'Customer',
            'timestamp' => $r['created_at_label'] ?: ($r['updated_at'] ?? ''),
        ]];
    }
    $design = json_decode($r['design_json'] ?: '{}', true);
    return [
        'orderId' => $r['order_id'],
        'userId' => $r['user_id'],
        'status' => $r['status'],
        'design' => $design,
        'tailor' => json_decode($r['tailor_json'] ?: '{}', true),
        'pricing' => $design['pricing'] ?? null,
        'fit' => $r['fit'],
        'contact' => $r['contact'],
        'notes' => $r['notes'],
        'tailorNote' => $r['tailor_note'] ?? '',
        'statusHistory' => $history,
        'measurements' => json_decode($r['measurements_json'] ?: '{}', true),
        'createdAt' => $r['created_at_label'],
        'createdAtMs' => (int)$r['created_at_ms'],
    ];
};

if ($method === 'GET' && $route === '/api/orders') {
    if ($userId) {
        $stmt = $pdo->prepare('SELECT * FROM orders WHERE user_id = :uid ORDER BY created_at_ms DESC LIMIT 100');
        $stmt->execute([':uid' => $userId]);
    } else {
        $stmt = $pdo->query('SELECT * FROM orders ORDER BY created_at_ms DESC LIMIT 100');
    }
    $orders = array_map($mapOrderRow, $stmt->fetchAll());
    jsonResponse(['ok' => true, 'orders' => $orders]);
}

if ($method === 'POST' && $route === '/api/orders') {
    $body = readJsonBody();
    $orderId = (string)($body['orderId'] ?? ('TLR-' . random_int(1000, 9999)));
    $uid = $userId ?: (string)($body['userId'] ?? 'local');
    $design = $body['design'] ?? [];
    if (!empty($body['pricing'])) {
        $design['pricing'] = $body['pricing'];
    }
    if (!empty($design['thumb'])) {
        $design['thumb'] = saveDataUrlImage($design['thumb'], $cfg['upload_dir'], 'orders', $orderId) ?? $design['thumb'];
    }
    $tailor = $body['tailor'] ?? [];
    $ms = (int)round(microtime(true) * 1000);
    $createdAtLabel = (string)($body['createdAt'] ?? date('Y-m-d H:i:s'));
    $initialStatus = (string)($body['status'] ?? 'Sent to Tailor');
    $history = $body['statusHistory'] ?? [[
        'status' => $initialStatus,
        'note' => 'Design & measurements dispatched by customer',
        'by' => 'Customer',
        'timestamp' => $createdAtLabel,
    ]];

    $stmt = $pdo->prepare(
        'INSERT INTO orders (order_id, user_id, tailor_id, tailor_name, status, design_json, tailor_json, fit, contact, notes, tailor_note, status_history_json, measurements_json, created_at_label, created_at_ms)
         VALUES (:oid, :uid, :tid, :tname, :status, :djson, :tjson, :fit, :contact, :notes, :tnote, :shjson, :mjson, :clabel, :ms)'
    );
    $stmt->execute([
        ':oid' => $orderId,
        ':uid' => $uid,
        ':tid' => (string)($tailor['id'] ?? ''),
        ':tname' => (string)($tailor['name'] ?? ''),
        ':status' => $initialStatus,
        ':djson' => json_encode($design),
        ':tjson' => json_encode($tailor),
        ':fit' => (string)($body['fit'] ?? 'Regular Classic'),
        ':contact' => (string)($body['contact'] ?? ''),
        ':notes' => (string)($body['notes'] ?? ''),
        ':tnote' => '',
        ':shjson' => json_encode($history),
        ':mjson' => json_encode($body['measurements'] ?? []),
        ':clabel' => $createdAtLabel,
        ':ms' => $ms,
    ]);

    $notif = $pdo->prepare(
        'INSERT INTO notifications (id, user_id, order_id, category, title) VALUES (:id, :uid, :oid, :cat, :title)'
    );
    $notif->execute([
        ':id' => 'notif_' . $ms,
        ':uid' => $uid,
        ':oid' => $orderId,
        ':cat' => 'Order Placed',
        ':title' => sprintf('Order #%s dispatched to %s', $orderId, $tailor['name'] ?? 'Tailor'),
    ]);

    jsonResponse([
        'ok' => true,
        'order' => [
            'orderId' => $orderId,
            'userId' => $uid,
            'status' => $initialStatus,
            'design' => $design,
            'tailor' => $tailor,
            'pricing' => $design['pricing'] ?? null,
            'fit' => (string)($body['fit'] ?? 'Regular Classic'),
            'contact' => (string)($body['contact'] ?? ''),
            'notes' => (string)($body['notes'] ?? ''),
            'tailorNote' => '',
            'statusHistory' => $history,
            'measurements' => $body['measurements'] ?? [],
            'createdAt' => $createdAtLabel,
            'createdAtMs' => $ms,
        ],
    ]);
}

if ($method === 'PATCH' && preg_match('#^/api/orders/([^/]+)/stage$#', $route, $m)) {
    $orderId = urldecode($m[1]);
    $body = readJsonBody();
    $status = (string)($body['status'] ?? '');
    if (!in_array($status, ORDER_STAGES, true)) {
        jsonResponse(['ok' => false, 'error' => 'Invalid stage.'], 400);
    }
    if ($userId) {
        $stmt = $pdo->prepare('UPDATE orders SET status = :st WHERE order_id = :oid AND user_id = :uid');
        $stmt->execute([':st' => $status, ':oid' => $orderId, ':uid' => $userId]);
    } else {
        $stmt = $pdo->prepare('UPDATE orders SET status = :st WHERE order_id = :oid');
        $stmt->execute([':st' => $status, ':oid' => $orderId]);
    }
    jsonResponse(['ok' => true, 'order' => ['orderId' => $orderId, 'status' => $status]]);
}

if ($method === 'DELETE' && preg_match('#^/api/orders/([^/]+)$#', $route, $m)) {
    $orderId = urldecode($m[1]);
    if ($userId) {
        $stmt = $pdo->prepare('DELETE FROM orders WHERE order_id = :oid AND user_id = :uid');
        $stmt->execute([':oid' => $orderId, ':uid' => $userId]);
    } else {
        $stmt = $pdo->prepare('DELETE FROM orders WHERE order_id = :oid');
        $stmt->execute([':oid' => $orderId]);
    }
    jsonResponse(['ok' => true]);
}

// ============================================================
// TAILOR PORTAL AUTH, PROFILE & WORKSHOP QUEUE (/api/tailor/*)
// ============================================================
$mapTailorAccount = static function (array $r): array {
    return [
        'uid' => $r['uid'],
        'tailorId' => $r['tailor_id'],
        'name' => $r['name'],
        'shop' => $r['shop'],
        'city' => $r['city'],
        'phone' => $r['phone'],
        'category' => $r['category'],
        'specialties' => json_decode($r['specialties_json'] ?: '[]', true),
        'eta' => $r['eta'],
        'fee' => $r['fee'],
        'bio' => $r['bio'],
        'available' => (bool)$r['available'],
        'email' => $r['email'],
    ];
};

if ($method === 'POST' && $route === '/api/tailor/auth/signup') {
    $body = readJsonBody();
    $name = trim((string)($body['name'] ?? ''));
    $shop = trim((string)($body['shop'] ?? '')) ?: ($name . ' Atelier');
    $city = trim((string)($body['city'] ?? 'Mumbai'));
    $phone = trim((string)($body['phone'] ?? ''));
    $category = trim((string)($body['category'] ?? 'Shirts'));
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');

    if ($name === '' || $email === '' || strlen($password) < 6) {
        jsonResponse(['ok' => false, 'error' => 'Tailor name, email, and password (min 6 chars) are required.'], 400);
    }

    $chk = $pdo->prepare('SELECT uid FROM tailor_accounts WHERE email = :email LIMIT 1');
    $chk->execute([':email' => $email]);
    if ($chk->fetch()) {
        jsonResponse(['ok' => false, 'error' => 'A tailor account with this email already exists. Please Sign In.'], 409);
    }

    $ts = round(microtime(true) * 1000);
    $uid = 'tlr_acc_' . $ts;
    $tailorId = 'tlr_ws_' . $ts;
    $specs = [$category ?: 'Custom Fit', 'Bespoke Tailoring'];
    $bio = "Bespoke atelier led by $name";

    $insAcc = $pdo->prepare(
        'INSERT INTO tailor_accounts (uid, tailor_id, name, shop, city, phone, category, specialties_json, eta, fee, bio, available, email, password_hash)
         VALUES (:uid, :tid, :name, :shop, :city, :phone, :cat, :spec, :eta, :fee, :bio, 1, :email, :hash)'
    );
    $insAcc->execute([
        ':uid' => $uid,
        ':tid' => $tailorId,
        ':name' => $name,
        ':shop' => $shop,
        ':city' => $city,
        ':phone' => $phone,
        ':cat' => $category,
        ':spec' => json_encode($specs),
        ':eta' => '4 days',
        ':fee' => '₹999',
        ':bio' => $bio,
        ':email' => $email,
        ':hash' => password_hash($password, PASSWORD_BCRYPT),
    ]);

    $insDir = $pdo->prepare(
        'INSERT INTO tailors (id, owner_id, name, shop, city, phone, rating, reviews, category, specialties_json, eta, fee, bio, available, is_default, is_custom)
         VALUES (:id, :oid, :name, :shop, :city, :phone, :rating, 0, :cat, :spec, :eta, :fee, :bio, 1, 0, 0)'
    );
    $insDir->execute([
        ':id' => $tailorId,
        ':oid' => $uid,
        ':name' => $name,
        ':shop' => $shop,
        ':city' => $city,
        ':phone' => $phone,
        ':rating' => '5.0',
        ':cat' => $category,
        ':spec' => json_encode($specs),
        ':eta' => '4 days',
        ':fee' => '₹999',
        ':bio' => $bio,
    ]);

    $tailor = [
        'uid' => $uid,
        'tailorId' => $tailorId,
        'name' => $name,
        'shop' => $shop,
        'city' => $city,
        'phone' => $phone,
        'category' => $category,
        'specialties' => $specs,
        'eta' => '4 days',
        'fee' => '₹999',
        'bio' => $bio,
        'available' => true,
        'email' => $email,
    ];
    $token = createAuthToken(['uid' => $uid, 'email' => $email, 'role' => 'tailor'], $cfg['app_secret']);
    jsonResponse(['ok' => true, 'tailor' => $tailor, 'token' => $token]);
}

if ($method === 'POST' && $route === '/api/tailor/auth/login') {
    $body = readJsonBody();
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');
    $stmt = $pdo->prepare('SELECT * FROM tailor_accounts WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $email]);
    $row = $stmt->fetch();
    if (!$row) {
        jsonResponse(['ok' => false, 'error' => 'No tailor account found for this email. Switch to Register Workshop.'], 404);
    }
    if (!password_verify($password, $row['password_hash'])) {
        jsonResponse(['ok' => false, 'error' => 'Incorrect password for this tailor account.'], 401);
    }
    $tailor = $mapTailorAccount($row);
    $token = createAuthToken(['uid' => $row['uid'], 'email' => $row['email'], 'role' => 'tailor'], $cfg['app_secret']);
    jsonResponse(['ok' => true, 'tailor' => $tailor, 'token' => $token]);
}

if ($method === 'GET' && $route === '/api/tailor/profile') {
    if (!$userId) {
        jsonResponse(['ok' => false, 'error' => 'Missing tailor user id.'], 401);
    }
    $stmt = $pdo->prepare('SELECT * FROM tailor_accounts WHERE uid = :uid LIMIT 1');
    $stmt->execute([':uid' => $userId]);
    $row = $stmt->fetch();
    jsonResponse(['ok' => true, 'tailor' => $row ? $mapTailorAccount($row) : null]);
}

if ($method === 'PUT' && $route === '/api/tailor/profile') {
    if (!$userId) {
        jsonResponse(['ok' => false, 'error' => 'Missing tailor user id.'], 401);
    }
    $body = readJsonBody();
    $stmt = $pdo->prepare('SELECT * FROM tailor_accounts WHERE uid = :uid LIMIT 1');
    $stmt->execute([':uid' => $userId]);
    $existing = $stmt->fetch();
    if (!$existing) {
        jsonResponse(['ok' => false, 'error' => 'Tailor account not found.'], 404);
    }

    $merged = [
        'name' => $body['name'] ?? $existing['name'],
        'shop' => $body['shop'] ?? $existing['shop'],
        'city' => $body['city'] ?? $existing['city'],
        'phone' => $body['phone'] ?? $existing['phone'],
        'category' => $body['category'] ?? $existing['category'],
        'eta' => $body['eta'] ?? $existing['eta'],
        'fee' => $body['fee'] ?? $existing['fee'],
        'bio' => $body['bio'] ?? $existing['bio'],
        'available' => array_key_exists('available', $body) ? ($body['available'] ? 1 : 0) : (int)$existing['available'],
        'specialties' => isset($body['specialties']) ? json_encode($body['specialties']) : $existing['specialties_json'],
    ];

    $updAcc = $pdo->prepare(
        'UPDATE tailor_accounts SET name = :name, shop = :shop, city = :city, phone = :phone,
         category = :cat, eta = :eta, fee = :fee, bio = :bio, available = :avail, specialties_json = :spec
         WHERE uid = :uid'
    );
    $updAcc->execute([
        ':name' => $merged['name'],
        ':shop' => $merged['shop'],
        ':city' => $merged['city'],
        ':phone' => $merged['phone'],
        ':cat' => $merged['category'],
        ':eta' => $merged['eta'],
        ':fee' => $merged['fee'],
        ':bio' => $merged['bio'],
        ':avail' => $merged['available'],
        ':spec' => $merged['specialties'],
        ':uid' => $userId,
    ]);

    $updDir = $pdo->prepare(
        'UPDATE tailors SET name = :name, shop = :shop, city = :city, phone = :phone,
         category = :cat, eta = :eta, fee = :fee, bio = :bio, available = :avail, specialties_json = :spec
         WHERE id = :tid'
    );
    $updDir->execute([
        ':name' => $merged['name'],
        ':shop' => $merged['shop'],
        ':city' => $merged['city'],
        ':phone' => $merged['phone'],
        ':cat' => $merged['category'],
        ':eta' => $merged['eta'],
        ':fee' => $merged['fee'],
        ':bio' => $merged['bio'],
        ':avail' => $merged['available'],
        ':spec' => $merged['specialties'],
        ':tid' => $existing['tailor_id'],
    ]);

    $refetch = $pdo->prepare('SELECT * FROM tailor_accounts WHERE uid = :uid LIMIT 1');
    $refetch->execute([':uid' => $userId]);
    jsonResponse(['ok' => true, 'tailor' => $mapTailorAccount($refetch->fetch())]);
}

if ($method === 'GET' && $route === '/api/tailor/orders') {
    $scope = $_GET['scope'] ?? 'all';
    $tailorId = trim((string)($_GET['tailorId'] ?? ''));
    $tailorName = trim((string)($_GET['tailorName'] ?? ''));

    if ($scope === 'assigned' && ($tailorId !== '' || $tailorName !== '')) {
        $stmt = $pdo->prepare(
            'SELECT * FROM orders WHERE tailor_id = :tid OR LOWER(tailor_name) = LOWER(:tname) ORDER BY created_at_ms DESC LIMIT 100'
        );
        $stmt->execute([':tid' => $tailorId, ':tname' => $tailorName]);
    } else {
        $stmt = $pdo->query('SELECT * FROM orders ORDER BY created_at_ms DESC LIMIT 100');
    }
    $orders = array_map($mapOrderRow, $stmt->fetchAll());
    jsonResponse(['ok' => true, 'orders' => $orders]);
}

if ($method === 'PATCH' && preg_match('#^/api/tailor/orders/([^/]+)/stage$#', $route, $m)) {
    $orderId = urldecode($m[1]);
    $body = readJsonBody();
    $status = $body['status'] ?? null;
    $tailorNote = $body['tailorNote'] ?? null;

    if ($status !== null && !in_array($status, ORDER_STAGES, true)) {
        jsonResponse(['ok' => false, 'error' => 'Invalid stage.'], 400);
    }

    $chk = $pdo->prepare('SELECT * FROM orders WHERE order_id = :oid LIMIT 1');
    $chk->execute([':oid' => $orderId]);
    $existing = $chk->fetch();
    if (!$existing) {
        jsonResponse(['ok' => false, 'error' => 'Order not found.'], 404);
    }

    $nextStatus = $status ?? $existing['status'];
    $nextNote = $tailorNote !== null ? (string)$tailorNote : (string)$existing['tailor_note'];
    $history = json_decode($existing['status_history_json'] ?? '[]', true);
    if (!is_array($history) || count($history) === 0) {
        $history = [[
            'status' => $existing['status'] ?: 'Sent to Tailor',
            'note' => 'Order dispatched by customer',
            'by' => 'Customer',
            'timestamp' => $existing['created_at_label'] ?: date('Y-m-d H:i:s'),
        ]];
    }
    $actorName = trim((string)($body['updatedBy'] ?? 'Tailor'));
    $entryNote = $tailorNote !== null && trim((string)$tailorNote) !== ''
        ? trim((string)$tailorNote)
        : ('Status updated to ' . $nextStatus);
    $history[] = [
        'status' => $nextStatus,
        'note' => $entryNote,
        'by' => $actorName ?: 'Tailor',
        'timestamp' => date('Y-m-d H:i:s'),
    ];

    $upd = $pdo->prepare('UPDATE orders SET status = :st, tailor_note = :tn, status_history_json = :sh WHERE order_id = :oid');
    $upd->execute([
        ':st' => $nextStatus,
        ':tn' => $nextNote,
        ':sh' => json_encode($history),
        ':oid' => $orderId,
    ]);

    $notif = $pdo->prepare(
        'INSERT INTO notifications (id, user_id, order_id, category, title) VALUES (:id, :uid, :oid, :cat, :title)'
    );
    $notif->execute([
        ':id' => 'notif_' . round(microtime(true) * 1000),
        ':uid' => $existing['user_id'],
        ':oid' => $orderId,
        ':cat' => 'Order Stage Update',
        ':title' => sprintf('Order #%s moved to "%s"', $orderId, $nextStatus),
    ]);

    $refetch = $pdo->prepare('SELECT * FROM orders WHERE order_id = :oid LIMIT 1');
    $refetch->execute([':oid' => $orderId]);
    jsonResponse(['ok' => true, 'order' => $mapOrderRow($refetch->fetch())]);
}

jsonResponse(['ok' => false, 'error' => 'Endpoint not found: ' . $method . ' ' . $route], 404);

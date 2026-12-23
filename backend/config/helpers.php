<?php
declare(strict_types=1);

const ORDER_STAGES = [
    'Sent to Tailor',
    'Accepted / Designing Acknowledged',
    'Pattern Cutting',
    'Stitching in Progress',
    'Quality Check',
    'Ready / Dispatched',
];

function getExampleVtonItems(): array {
    return [
        ['id' => 'repo_person_1', 'name' => 'Studio Editorial (Woman)', 'url' => '/trend_1.png', 'role' => 'person', 'width' => 1024, 'height' => 1024],
        ['id' => 'repo_person_2', 'name' => 'Studio Linen (Man)', 'url' => '/trend_2.png', 'role' => 'person', 'width' => 1024, 'height' => 1024],
        ['id' => 'repo_person_3', 'name' => 'Runway Couture Model', 'url' => '/futuristic_dress_ai_1778556219358.png', 'role' => 'person', 'width' => 1024, 'height' => 1024],
        ['id' => 'repo_person_4', 'name' => 'Streetwear Lookbook', 'url' => '/neon_streetwear_jacket_1778556337428.png', 'role' => 'person', 'width' => 1024, 'height' => 1024],
        ['id' => 'studio_polo', 'name' => 'Oatmeal Knit Polo', 'url' => '/garment_polo.jpg', 'role' => 'garment', 'category' => 'tops', 'transparent' => false, 'width' => 1024, 'height' => 1024],
        ['id' => 'studio_hoodie', 'name' => 'Charcoal Fleece Hoodie', 'url' => '/garment_hoodie.jpg', 'role' => 'garment', 'category' => 'tops', 'transparent' => false, 'width' => 1024, 'height' => 1024],
        ['id' => 'studio_jacket', 'name' => 'Slate Leather Bomber', 'url' => '/garment_jacket.jpg', 'role' => 'garment', 'category' => 'tops', 'transparent' => false, 'width' => 1024, 'height' => 1024],
        ['id' => 'studio_shirt', 'name' => 'Tailored Oxford Shirt', 'url' => '/garment_shirt.jpg', 'role' => 'garment', 'category' => 'tops', 'transparent' => false, 'width' => 1024, 'height' => 1024],
        ['id' => 'studio_tee', 'name' => 'Minimalist Slate Tee', 'url' => '/garment_tee.jpg', 'role' => 'garment', 'category' => 'tops', 'transparent' => false, 'width' => 1024, 'height' => 1024],
        ['id' => 'studio_sweatshirt', 'name' => 'Olive Rib Sweatshirt', 'url' => '/garment_sweatshirt.jpg', 'role' => 'garment', 'category' => 'tops', 'transparent' => false, 'width' => 1024, 'height' => 1024],
        ['id' => 'studio_dress', 'name' => 'Sculpted Silk Dress', 'url' => '/garment_dress.jpg', 'role' => 'garment', 'category' => 'one-pieces', 'transparent' => false, 'width' => 1024, 'height' => 1024],
        ['id' => 'studio_jeans', 'name' => 'Indigo Selvedge Jeans', 'url' => '/garment_jeans.jpg', 'role' => 'garment', 'category' => 'bottoms', 'transparent' => false, 'width' => 1024, 'height' => 1024],
    ];
}

function sendCorsHeaders(): void {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-User-Id, X-User-Email');
}

function jsonResponse(array $payload, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function readJsonBody(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function base64UrlEncode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string {
    return base64_decode(strtr($data, '-_', '+/')) ?: '';
}

function createAuthToken(array $claims, string $secret): string {
    $header = base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $claims['exp'] = time() + 60 * 60 * 24 * 14;
    $payload = base64UrlEncode(json_encode($claims));
    $sig = base64UrlEncode(hash_hmac('sha256', "$header.$payload", $secret, true));
    return "$header.$payload.$sig";
}

function verifyAuthToken(string $token, string $secret): ?array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        return null;
    }
    [$h, $p, $s] = $parts;
    $expected = base64UrlEncode(hash_hmac('sha256', "$h.$p", $secret, true));
    if (!hash_equals($expected, $s)) {
        return null;
    }
    $data = json_decode(base64UrlDecode($p), true);
    if (!is_array($data) || ($data['exp'] ?? 0) < time()) {
        return null;
    }
    return $data;
}

function getRequestUser(string $secret): ?array {
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/^Bearer\s+(.+)$/i', $authHeader, $m)) {
        $claims = verifyAuthToken(trim($m[1]), $secret);
        if ($claims && !empty($claims['uid'])) {
            return $claims;
        }
    }
    $uidHeader = $_SERVER['HTTP_X_USER_ID'] ?? ($_SERVER['HTTP_X_USER_EMAIL'] ?? '');
    if ($uidHeader !== '') {
        return ['uid' => $uidHeader, 'role' => 'designer'];
    }
    return null;
}

function saveDataUrlImage(?string $dataUrl, string $uploadDir, string $subFolder, string $prefix): ?string {
    if (!$dataUrl) {
        return null;
    }
    if (!str_starts_with($dataUrl, 'data:image/')) {
        return $dataUrl;
    }
    if (!preg_match('/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i', $dataUrl, $m)) {
        return $dataUrl;
    }
    $ext = strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
    $bin = base64_decode($m[2], true);
    if ($bin === false) {
        return $dataUrl;
    }
    $targetDir = rtrim($uploadDir, '/\\') . DIRECTORY_SEPARATOR . $subFolder;
    if (!is_dir($targetDir)) {
        mkdir($targetDir, 0775, true);
    }
    $safeName = preg_replace('/[^a-zA-Z0-9_-]/', '_', $prefix) . '.' . $ext;
    $fullPath = $targetDir . DIRECTORY_SEPARATOR . $safeName;
    if (file_put_contents($fullPath, $bin) === false) {
        return $dataUrl;
    }
    return '/uploads/' . $subFolder . '/' . $safeName;
}

function analyzeSkinToneHex(string $hex = '#c68b67'): array {
    $clean = str_pad(ltrim($hex, '#'), 6, 'c');
    $r = hexdec(substr($clean, 0, 2)) ?: 198;
    $g = hexdec(substr($clean, 2, 2)) ?: 139;
    $b = hexdec(substr($clean, 4, 2)) ?: 103;
    $warmScore = $r - $b;
    $undertone = $warmScore > 26 ? 'Warm' : ($warmScore < 12 ? 'Cool' : 'Neutral');
    $luma = 0.299 * $r + 0.587 * $g + 0.114 * $b;
    $depth = $luma > 185 ? 'Light' : ($luma > 125 ? 'Intermediate / Medium' : 'Rich / Deep');
    $normHex = sprintf('#%02x%02x%02x', $r, $g, $b);

    if ($undertone === 'Warm') {
        return [
            'face_detected' => false,
            'skin_hex' => $normHex,
            'season' => 'Autumn / Spring (Warm)',
            'depth' => $depth,
            'undertone' => $undertone,
            'contrast' => 'Medium',
            'ita_degrees' => 28,
            'top_colors' => [
                ['name' => 'Olive Green', 'hex' => '#556B2F', 'reason' => 'Earthy green complements warm golden undertones.'],
                ['name' => 'Terracotta Rust', 'hex' => '#B84A39', 'reason' => 'Rich warm shade enhances healthy skin glow.'],
                ['name' => 'Warm Ivory', 'hex' => '#F5EFE0', 'reason' => 'Softer and warmer than stark optical white.'],
                ['name' => 'Petrol Teal', 'hex' => '#1F6F78', 'reason' => 'Warm-leaning blue gives crisp contrast.'],
            ],
            'bottom_colors' => [
                ['name' => 'Warm Khaki', 'hex' => '#C3A887', 'reason' => 'Balanced neutral trouser tone for warm palettes.'],
                ['name' => 'Dark Indigo', 'hex' => '#1F2E4D', 'reason' => 'Classic dark pairing with earthy tops.'],
            ],
            'avoid_colors' => [['name' => 'Neon Cool Pink', 'hex' => '#FF4FA3', 'reason' => 'Clashes with golden skin warmth.']],
        ];
    }
    if ($undertone === 'Cool') {
        return [
            'face_detected' => false,
            'skin_hex' => $normHex,
            'season' => 'Winter / Summer (Cool)',
            'depth' => $depth,
            'undertone' => $undertone,
            'contrast' => 'High',
            'ita_degrees' => 35,
            'top_colors' => [
                ['name' => 'Royal Cobalt', 'hex' => '#1D4ED8', 'reason' => 'Crisp cool blue brightens cool undertones.'],
                ['name' => 'Emerald Green', 'hex' => '#047857', 'reason' => 'Jewel tone creates clean studio contrast.'],
                ['name' => 'Burgundy Wine', 'hex' => '#7F1D1D', 'reason' => 'Deep cool red flatters cool skin tones.'],
                ['name' => 'Pure White', 'hex' => '#F8FAFC', 'reason' => 'Crisp high-contrast classic.'],
            ],
            'bottom_colors' => [
                ['name' => 'Jet Black', 'hex' => '#111827', 'reason' => 'Sharp foundational staple.'],
                ['name' => 'Slate Charcoal', 'hex' => '#475569', 'reason' => 'Smooth cool neutral pairing.'],
            ],
            'avoid_colors' => [['name' => 'Mustard Yellow', 'hex' => '#CA8A04', 'reason' => 'May clash with rosy/cool undertones.']],
        ];
    }
    return [
        'face_detected' => false,
        'skin_hex' => $normHex,
        'season' => 'Neutral Balanced',
        'depth' => $depth,
        'undertone' => $undertone,
        'contrast' => 'Medium',
        'ita_degrees' => 30,
        'top_colors' => [
            ['name' => 'Deep Navy', 'hex' => '#1E3A5F', 'reason' => 'Universally sharp across neutral lighting.'],
            ['name' => 'Sage Forest', 'hex' => '#2E5A44', 'reason' => 'Balanced earthy green.'],
            ['name' => 'Soft Off-White', 'hex' => '#F4F1EA', 'reason' => 'Fresh daylight highlight.'],
            ['name' => 'Berry Maroon', 'hex' => '#7B2D3B', 'reason' => 'Deep balanced accent tone.'],
        ],
        'bottom_colors' => [
            ['name' => 'Stone Khaki', 'hex' => '#C2B29B', 'reason' => 'Clean casual contrast.'],
            ['name' => 'Charcoal Gray', 'hex' => '#3F3F46', 'reason' => 'Polished everyday trouser shade.'],
        ],
        'avoid_colors' => [['name' => 'Neon Yellow', 'hex' => '#E2FF32', 'reason' => 'Overpowers natural skin balance.']],
    ];
}

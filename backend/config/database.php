<?php
declare(strict_types=1);

function getDefaultTailorsSeed(): array {
    return [
        [
            'id' => 'tlr_1',
            'name' => 'Aarav Verma',
            'shop' => 'Verma Bespoke Atelier',
            'city' => 'Mumbai',
            'phone' => '',
            'rating' => '4.9',
            'reviews' => 142,
            'category' => 'Shirts',
            'specialties' => ['Polo Shirt', 'Shirt', 'T-Shirt'],
            'eta' => '4 days',
            'fee' => '₹899',
            'bio' => 'Master cutter for spread-collar polos, Oxford shirts & custom pique knits.',
        ],
        [
            'id' => 'tlr_2',
            'name' => 'Elena Rossi',
            'shop' => 'Milano Sartoria Direct',
            'city' => 'Milan / Global',
            'phone' => '',
            'rating' => '5.0',
            'reviews' => 98,
            'category' => 'Couture',
            'specialties' => ['Dress', 'Skirt', "Women's Top"],
            'eta' => '5 days',
            'fee' => '₹1,499',
            'bio' => 'Couture drape specialist for silk dresses, structured tops & tailored skirts.',
        ],
        [
            'id' => 'tlr_3',
            'name' => 'Karthik Rao',
            'shop' => 'Urban Stitch Lab',
            'city' => 'Bengaluru',
            'phone' => '',
            'rating' => '4.8',
            'reviews' => 116,
            'category' => 'Outerwear',
            'specialties' => ['Hoodie', 'Sweatshirt', 'Jacket'],
            'eta' => '4 days',
            'fee' => '₹1,199',
            'bio' => 'Heavyweight fleece hoodies, bomber jackets & ribbed streetwear blocks.',
        ],
        [
            'id' => 'tlr_4',
            'name' => 'Zain Siddiqui',
            'shop' => 'Heritage Selvedge Co.',
            'city' => 'New Delhi',
            'phone' => '',
            'rating' => '4.8',
            'reviews' => 87,
            'category' => 'Denim',
            'specialties' => ['Jeans', 'Trousers'],
            'eta' => '3 days',
            'fee' => '₹1,099',
            'bio' => 'Raw indigo selvedge denim & tapered pleated trousers with bar-tack stitching.',
        ],
        [
            'id' => 'tlr_5',
            'name' => 'Meera Nair',
            'shop' => 'Atelier Silk & Linen',
            'city' => 'Chennai',
            'phone' => '',
            'rating' => '4.9',
            'reviews' => 109,
            'category' => 'Shirts',
            'specialties' => ['Shirt', "Women's Top", 'Dress'],
            'eta' => '4 days',
            'fee' => '₹999',
            'bio' => 'Breathable organic linen & mulberry silk garments finished with French seams.',
        ],
        [
            'id' => 'tlr_6',
            'name' => 'Noah Vance',
            'shop' => 'Vance Outerwear Guild',
            'city' => 'Hyderabad',
            'phone' => '',
            'rating' => '4.7',
            'reviews' => 74,
            'category' => 'Outerwear',
            'specialties' => ['Jacket', 'Leather', 'Hoodie'],
            'eta' => '6 days',
            'fee' => '₹1,699',
            'bio' => 'Technical shell & full-grain leather jackets with YKK metal hardware.',
        ],
    ];
}

function initSqliteSchema(PDO $pdo): void {
    $stmts = [
        "CREATE TABLE IF NOT EXISTS users (
            uid TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT DEFAULT '',
            password_hash TEXT NOT NULL,
            auth_provider TEXT DEFAULT 'local',
            photo_url TEXT DEFAULT NULL,
            role TEXT DEFAULT 'designer',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS tailor_accounts (
            uid TEXT PRIMARY KEY,
            tailor_id TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            shop TEXT NOT NULL,
            city TEXT DEFAULT 'Studio',
            phone TEXT DEFAULT '',
            category TEXT DEFAULT 'Shirts',
            specialties_json TEXT NOT NULL,
            eta TEXT DEFAULT '4 days',
            fee TEXT DEFAULT '$32',
            bio TEXT DEFAULT '',
            available INTEGER DEFAULT 1,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS tailors (
            id TEXT PRIMARY KEY,
            owner_id TEXT DEFAULT NULL,
            name TEXT NOT NULL,
            shop TEXT NOT NULL,
            city TEXT DEFAULT 'Studio',
            phone TEXT DEFAULT '',
            rating TEXT DEFAULT '5.0',
            reviews INTEGER DEFAULT 0,
            category TEXT DEFAULT 'Shirts',
            specialties_json TEXT NOT NULL,
            eta TEXT DEFAULT '4 days',
            fee TEXT DEFAULT '$32',
            bio TEXT DEFAULT '',
            available INTEGER DEFAULT 1,
            is_default INTEGER DEFAULT 0,
            is_custom INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS designs (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            title TEXT NOT NULL,
            garment TEXT NOT NULL,
            fabric TEXT NOT NULL,
            colors_json TEXT NOT NULL,
            layers_json TEXT DEFAULT NULL,
            placement_json TEXT DEFAULT NULL,
            thumb TEXT DEFAULT NULL,
            updated_at TEXT DEFAULT '',
            updated_at_ms INTEGER NOT NULL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS orders (
            order_id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            tailor_id TEXT DEFAULT NULL,
            tailor_name TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Sent to Tailor',
            design_json TEXT NOT NULL,
            tailor_json TEXT NOT NULL,
            fit TEXT DEFAULT 'Regular Classic',
            contact TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            tailor_note TEXT DEFAULT '',
            status_history_json TEXT DEFAULT NULL,
            measurements_json TEXT NOT NULL,
            created_at_label TEXT DEFAULT '',
            created_at_ms INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )",
        "CREATE TABLE IF NOT EXISTS vton_items (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            name TEXT NOT NULL,
            url TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'garment',
            kind TEXT NOT NULL DEFAULT 'garment',
            category TEXT DEFAULT 'tops',
            transparent INTEGER DEFAULT 0,
            width INTEGER DEFAULT 768,
            height INTEGER DEFAULT 960,
            created_at_ms INTEGER NOT NULL DEFAULT 0
        )",
        "CREATE TABLE IF NOT EXISTS color_analyses (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            season TEXT NOT NULL,
            skin_hex TEXT NOT NULL,
            depth TEXT DEFAULT '',
            undertone TEXT DEFAULT '',
            contrast TEXT DEFAULT '',
            ita_degrees INTEGER DEFAULT 30,
            analysis_json TEXT NOT NULL,
            created_at_ms INTEGER NOT NULL DEFAULT 0
        )",
        "CREATE TABLE IF NOT EXISTS notifications (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            order_id TEXT DEFAULT NULL,
            category TEXT DEFAULT 'Order Update',
            title TEXT NOT NULL,
            is_read INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )",
    ];
    foreach ($stmts as $sql) {
        $pdo->exec($sql);
    }
    $cols = $pdo->query("PRAGMA table_info(orders)")->fetchAll();
    $colNames = array_column($cols, 'name');
    if (!in_array('status_history_json', $colNames, true)) {
        $pdo->exec("ALTER TABLE orders ADD COLUMN status_history_json TEXT DEFAULT NULL");
    }
}

function seedDefaultTailorsIfEmpty(PDO $pdo): void {
    $count = (int)$pdo->query("SELECT COUNT(*) FROM tailors WHERE is_default = 1")->fetchColumn();
    if ($count > 0) {
        // Ensure existing default tailors and migrated accounts use INR fees
        $upd = $pdo->prepare("UPDATE tailors SET fee = :fee WHERE id = :id AND fee LIKE '$%'");
        foreach (getDefaultTailorsSeed() as $t) {
            $upd->execute([':fee' => $t['fee'], ':id' => $t['id']]);
        }
        $pdo->exec("UPDATE tailors SET fee = '₹999' WHERE fee LIKE '$%'");
        $pdo->exec("UPDATE tailor_accounts SET fee = '₹999' WHERE fee LIKE '$%'");
        return;
    }
    $stmt = $pdo->prepare(
        "INSERT INTO tailors (id, owner_id, name, shop, city, phone, rating, reviews, category, specialties_json, eta, fee, bio, available, is_default, is_custom)
         VALUES (:id, NULL, :name, :shop, :city, :phone, :rating, :reviews, :category, :spec, :eta, :fee, :bio, 1, 1, 0)"
    );
    foreach (getDefaultTailorsSeed() as $t) {
        $stmt->execute([
            ':id' => $t['id'],
            ':name' => $t['name'],
            ':shop' => $t['shop'],
            ':city' => $t['city'],
            ':phone' => $t['phone'],
            ':rating' => $t['rating'],
            ':reviews' => $t['reviews'],
            ':category' => $t['category'],
            ':spec' => json_encode($t['specialties']),
            ':eta' => $t['eta'],
            ':fee' => $t['fee'],
            ':bio' => $t['bio'],
        ]);
    }
}

function createPdoConnection(array $cfg): array {
    $driver = $cfg['db_driver'] ?? 'mysql';

    if ($driver === 'mysql') {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            $cfg['db_host'],
            $cfg['db_port'],
            $cfg['db_name']
        );
        try {
            $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
            try {
                $chkCol = $pdo->query("SHOW COLUMNS FROM orders LIKE 'status_history_json'")->fetch();
                if (!$chkCol) {
                    $pdo->exec("ALTER TABLE orders ADD COLUMN status_history_json LONGTEXT DEFAULT NULL AFTER tailor_note");
                }
            } catch (Throwable $ignore) {}
            seedDefaultTailorsIfEmpty($pdo);
            return [$pdo, 'mysql'];
        } catch (Throwable $e) {
            // Fall back to SQLite if MySQL server is not yet started
            if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
                throw new RuntimeException('MySQL connection failed and pdo_sqlite is unavailable: ' . $e->getMessage());
            }
        }
    }

    $sqlitePath = $cfg['sqlite_path'];
    $dir = dirname($sqlitePath);
    if (!is_dir($dir)) {
        mkdir($dir, 0775, true);
    }
    $pdo = new PDO('sqlite:' . $sqlitePath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    initSqliteSchema($pdo);
    seedDefaultTailorsIfEmpty($pdo);
    return [$pdo, 'sqlite'];
}

# 3D Fashion — PHP & SQL Backend

This folder contains the **PHP 8 + PDO SQL** backend for the 3D Fashion Customer Studio and Tailor Workshop Portal.

## Structure
- `database/schema.sql` — Full MySQL / MariaDB schema (`atelier_3d_cad` database: `users`, `tailor_accounts`, `tailors`, `designs`, `orders`, `vton_items`, `color_analyses`, `notifications`).
- `database/seed.sql` — Seeds the 6 curated master tailors.
- `config/config.php`, `config/database.php`, `config/helpers.php` — Environment loader, MySQL/SQLite PDO connection factory, HMAC JWT auth tokens, and upload helpers.
- `public/index.php` — REST API front controller (`/api/status`, `/api/auth/*`, `/api/designs`, `/api/tailors`, `/api/orders`, `/api/upload`, `/api/color-advice`, `/api/tailor/*`).
- `router.php` — Built-in PHP dev server router (`php -S 127.0.0.1:8765 router.php`).
- `.htaccess` — Apache rewrite rules for XAMPP `htdocs`.

## Setup with XAMPP (MySQL + phpMyAdmin + PHP)
1. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. Open **phpMyAdmin** (`http://localhost/phpmyadmin`).
3. Click **Import** and import `backend/database/schema.sql`, then import `backend/database/seed.sql`.
4. Copy `backend/.env.example` to `backend/.env` (default XAMPP credentials `DB_USER=root`, `DB_PASS=` already match).
5. Start the PHP API server on port `8765` (using XAMPP's PHP):
   ```powershell
   cd backend
   C:\xampp\php\php.exe -S 127.0.0.1:8765 router.php
   ```
   *(If MySQL is stopped, the backend automatically falls back to `backend/database/atelier.sqlite` via `pdo_sqlite`.)*

# 3D Fashion — Full-Stack Web Application (Vite + PHP + SQL)

## Workspace Organization

- **`web_frontend/`** — Vite + Three.js WebGL2 frontend:
  - `index.html`, `src/styles/atelier.css`, `src/main.js` — Customer Studio (Authentication, Home Dashboard, 3D Clothing Design Studio, Virtual Try-On Studio, Camera Colour Advisor, and Tailor Dispatch).
  - `tailor.html`, `src/tailor/tailor.css`, `src/tailor/tailorApp.js`, `src/tailor/tailorService.js` — Tailor Workshop Login & Production Dashboard (`/tailor.html`).
  - `src/api/client.js` — REST API client talking to the PHP + SQL backend (`/api/*`).
  - `public/` — 3D models (`corset.glb`, `model.glb`), PBR fabric normal maps (`fabric_normal.png`), and garment/portrait assets.
- **`backend/`** — PHP 8 + PDO SQL Backend (MySQL/MariaDB via XAMPP or SQLite):
  - `database/schema.sql` & `database/seed.sql` — MySQL schema (`atelier_3d_cad`) and default 6 master tailors seed.
  - `config/config.php`, `config/database.php`, `config/helpers.php` — PDO connection factory, JWT auth tokens, and image upload storage.
  - `public/index.php` & `router.php` — REST API front controller (`/api/status`, `/api/auth/*`, `/api/designs`, `/api/tailors`, `/api/orders`, `/api/upload`, `/api/color-advice`, `/api/tailor/*`).
  - `.htaccess` — Apache rewrite rules for XAMPP `htdocs`.

## Quick Start

### 1. Database & PHP Backend (`backend/`)
1. Start **Apache** and **MySQL** in XAMPP, open `http://localhost/phpmyadmin`, and import `backend/database/schema.sql` and `backend/database/seed.sql`.
2. Start the PHP backend server:
   ```powershell
   cd backend
   C:\xampp\php\php.exe -S 127.0.0.1:8765 router.php
   ```

### 2. Frontend (`web_frontend/`)
```powershell
cd web_frontend
npm install
npm run dev
```

- **Customer Studio:** `http://localhost:8000/`
- **Tailor Portal:** `http://localhost:8000/tailor.html`

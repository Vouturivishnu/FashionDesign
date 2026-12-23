-- Atelier 3D CAD — MySQL / MariaDB Database Schema (XAMPP / phpMyAdmin Compatible)

CREATE DATABASE IF NOT EXISTS `atelier_3d_cad`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `atelier_3d_cad`;

-- 1. Customer User Accounts
CREATE TABLE IF NOT EXISTS `users` (
  `uid` VARCHAR(64) NOT NULL PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(190) NOT NULL UNIQUE,
  `phone` VARCHAR(40) DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL,
  `auth_provider` VARCHAR(32) DEFAULT 'local',
  `photo_url` TEXT DEFAULT NULL,
  `role` VARCHAR(32) DEFAULT 'designer',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tailor Workshop Accounts
CREATE TABLE IF NOT EXISTS `tailor_accounts` (
  `uid` VARCHAR(64) NOT NULL PRIMARY KEY,
  `tailor_id` VARCHAR(64) NOT NULL UNIQUE,
  `name` VARCHAR(120) NOT NULL,
  `shop` VARCHAR(160) NOT NULL,
  `city` VARCHAR(120) DEFAULT 'Studio',
  `phone` VARCHAR(40) DEFAULT '',
  `category` VARCHAR(64) DEFAULT 'Shirts',
  `specialties_json` TEXT NOT NULL,
  `eta` VARCHAR(40) DEFAULT '4 days',
  `fee` VARCHAR(32) DEFAULT '$32',
  `bio` TEXT DEFAULT NULL,
  `available` TINYINT(1) DEFAULT 1,
  `email` VARCHAR(190) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tailor Directory (Master Tailors + Workshop Accounts + Customer Personal Tailors)
CREATE TABLE IF NOT EXISTS `tailors` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `owner_id` VARCHAR(64) DEFAULT NULL,
  `name` VARCHAR(120) NOT NULL,
  `shop` VARCHAR(160) NOT NULL,
  `city` VARCHAR(120) DEFAULT 'Studio',
  `phone` VARCHAR(40) DEFAULT '',
  `rating` VARCHAR(16) DEFAULT '5.0',
  `reviews` INT DEFAULT 0,
  `category` VARCHAR(64) DEFAULT 'Shirts',
  `specialties_json` TEXT NOT NULL,
  `eta` VARCHAR(40) DEFAULT '4 days',
  `fee` VARCHAR(32) DEFAULT '$32',
  `bio` TEXT DEFAULT NULL,
  `available` TINYINT(1) DEFAULT 1,
  `is_default` TINYINT(1) DEFAULT 0,
  `is_custom` TINYINT(1) DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_tailors_owner` (`owner_id`),
  INDEX `idx_tailors_default` (`is_default`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Saved 3D Garment Designs
CREATE TABLE IF NOT EXISTS `designs` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `garment` VARCHAR(80) NOT NULL,
  `fabric` VARCHAR(80) NOT NULL,
  `colors_json` TEXT NOT NULL,
  `layers_json` LONGTEXT DEFAULT NULL,
  `placement_json` TEXT DEFAULT NULL,
  `thumb` LONGTEXT DEFAULT NULL,
  `updated_at` VARCHAR(64) DEFAULT '',
  `updated_at_ms` BIGINT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_designs_user_time` (`user_id`, `updated_at_ms`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Bespoke Tailor Orders & Pipeline Status
CREATE TABLE IF NOT EXISTS `orders` (
  `order_id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `tailor_id` VARCHAR(64) DEFAULT NULL,
  `tailor_name` VARCHAR(120) DEFAULT '',
  `status` VARCHAR(64) NOT NULL DEFAULT 'Sent to Tailor',
  `design_json` LONGTEXT NOT NULL,
  `tailor_json` TEXT NOT NULL,
  `fit` VARCHAR(80) DEFAULT 'Regular Classic',
  `contact` VARCHAR(190) DEFAULT '',
  `notes` TEXT DEFAULT NULL,
  `tailor_note` TEXT DEFAULT NULL,
  `status_history_json` LONGTEXT DEFAULT NULL,
  `measurements_json` TEXT NOT NULL,
  `created_at_label` VARCHAR(64) DEFAULT '',
  `created_at_ms` BIGINT NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_orders_user_time` (`user_id`, `created_at_ms`),
  INDEX `idx_orders_tailor` (`tailor_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Virtual Try-On Uploads & Outputs
CREATE TABLE IF NOT EXISTS `vton_items` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(180) NOT NULL,
  `url` LONGTEXT NOT NULL,
  `role` VARCHAR(32) NOT NULL DEFAULT 'garment',
  `kind` VARCHAR(32) NOT NULL DEFAULT 'garment',
  `category` VARCHAR(32) DEFAULT 'tops',
  `transparent` TINYINT(1) DEFAULT 0,
  `width` INT DEFAULT 768,
  `height` INT DEFAULT 960,
  `created_at_ms` BIGINT NOT NULL DEFAULT 0,
  INDEX `idx_vton_user_time` (`user_id`, `created_at_ms`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Camera Colour Advisor Analyses
CREATE TABLE IF NOT EXISTS `color_analyses` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `season` VARCHAR(120) NOT NULL,
  `skin_hex` VARCHAR(16) NOT NULL,
  `depth` VARCHAR(64) DEFAULT '',
  `undertone` VARCHAR(32) DEFAULT '',
  `contrast` VARCHAR(32) DEFAULT '',
  `ita_degrees` INT DEFAULT 30,
  `analysis_json` TEXT NOT NULL,
  `created_at_ms` BIGINT NOT NULL DEFAULT 0,
  INDEX `idx_color_user_time` (`user_id`, `created_at_ms`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Notifications Feed
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `order_id` VARCHAR(64) DEFAULT NULL,
  `category` VARCHAR(64) DEFAULT 'Order Update',
  `title` VARCHAR(255) NOT NULL,
  `is_read` TINYINT(1) DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_notif_user` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

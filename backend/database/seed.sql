-- Atelier 3D CAD — Default Master Tailors Seed (MySQL / MariaDB)
USE `atelier_3d_cad`;

INSERT INTO `tailors` (`id`, `owner_id`, `name`, `shop`, `city`, `phone`, `rating`, `reviews`, `category`, `specialties_json`, `eta`, `fee`, `bio`, `available`, `is_default`, `is_custom`)
VALUES
  ('tlr_1', NULL, 'Aarav Verma', 'Verma Bespoke Atelier', 'Mumbai', '', '4.9', 142, 'Shirts', '["Polo Shirt","Shirt","T-Shirt"]', '4 days', '₹899', 'Master cutter for spread-collar polos, Oxford shirts & custom pique knits.', 1, 1, 0),
  ('tlr_2', NULL, 'Elena Rossi', 'Milano Sartoria Direct', 'Milan / Global', '', '5.0', 98, 'Couture', '["Dress","Skirt","Women\'s Top"]', '5 days', '₹1,499', 'Couture drape specialist for silk dresses, structured tops & tailored skirts.', 1, 1, 0),
  ('tlr_3', NULL, 'Karthik Rao', 'Urban Stitch Lab', 'Bengaluru', '', '4.8', 116, 'Outerwear', '["Hoodie","Sweatshirt","Jacket"]', '4 days', '₹1,199', 'Heavyweight fleece hoodies, bomber jackets & ribbed streetwear blocks.', 1, 1, 0),
  ('tlr_4', NULL, 'Zain Siddiqui', 'Heritage Selvedge Co.', 'New Delhi', '', '4.8', 87, 'Denim', '["Jeans","Trousers"]', '3 days', '₹1,099', 'Raw indigo selvedge denim & tapered pleated trousers with bar-tack stitching.', 1, 1, 0),
  ('tlr_5', NULL, 'Meera Nair', 'Atelier Silk & Linen', 'Chennai', '', '4.9', 109, 'Shirts', '["Shirt","Women\'s Top","Dress"]', '4 days', '₹999', 'Breathable organic linen & mulberry silk garments finished with French seams.', 1, 1, 0),
  ('tlr_6', NULL, 'Noah Vance', 'Vance Outerwear Guild', 'Hyderabad', '', '4.7', 74, 'Outerwear', '["Jacket","Leather","Hoodie"]', '6 days', '₹1,699', 'Technical shell & full-grain leather jackets with YKK metal hardware.', 1, 1, 0)
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `shop` = VALUES(`shop`),
  `city` = VALUES(`city`),
  `rating` = VALUES(`rating`),
  `reviews` = VALUES(`reviews`),
  `category` = VALUES(`category`),
  `specialties_json` = VALUES(`specialties_json`),
  `eta` = VALUES(`eta`),
  `fee` = VALUES(`fee`),
  `bio` = VALUES(`bio`),
  `is_default` = 1;

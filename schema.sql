-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Nov 27, 2026 at 01:29 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.1.25

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `cafeorder_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `categories`
--

CREATE TABLE `categories` (
  `id` char(36) NOT NULL,
  `name` varchar(100) NOT NULL,
  `slug` varchar(120) NOT NULL,
  `description` text NOT NULL,
  `icon` varchar(80) DEFAULT '',
  `display_order` int(11) NOT NULL DEFAULT 0,
  `deleted_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `categories`
--

INSERT INTO `categories` (`id`, `name`, `slug`, `description`, `icon`, `display_order`, `deleted_at`, `created_at`, `updated_at`) VALUES
('cat-coffee', 'Coffee', 'coffee', 'Aneka kopi spesial', 'Coffee', 1, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('cat-noncoffee', 'Non Coffee', 'non-coffee', 'Minuman non kopi', 'CupSoda', 2, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('cat-pastry', 'Pastry', 'pastry', 'Snack dan roti', 'Croissant', 3, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38');

-- --------------------------------------------------------

--
-- Table structure for table `ingredients`
--

CREATE TABLE `ingredients` (
  `id` char(36) NOT NULL,
  `name` varchar(120) NOT NULL,
  `unit` varchar(20) NOT NULL,
  `stock` decimal(12,2) NOT NULL DEFAULT 0.00,
  `minimum_stock` decimal(12,2) NOT NULL DEFAULT 0.00,
  `cost_per_unit` decimal(12,2) NOT NULL DEFAULT 0.00,
  `deleted_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `ingredients`
--

INSERT INTO `ingredients` (`id`, `name`, `unit`, `stock`, `minimum_stock`, `cost_per_unit`, `deleted_at`, `created_at`, `updated_at`) VALUES
('ing-beans', 'Biji Kopi', 'gram', 4946.00, 1500.00, 0.35, NULL, '2026-08-15 16:30:38', '2026-08-15 18:29:53'),
('ing-croissant', 'Croissant', 'pcs', 40.00, 10.00, 8000.00, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('ing-milk', 'Susu', 'ml', 12000.00, 3000.00, 0.02, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('ing-tea', 'Green Tea', 'gram', 2000.00, 500.00, 0.18, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38');

-- --------------------------------------------------------

--
-- Table structure for table `menus`
--

CREATE TABLE `menus` (
  `id` char(36) NOT NULL,
  `category_id` char(36) NOT NULL,
  `name` varchar(150) NOT NULL,
  `description` text NOT NULL,
  `price` int(11) NOT NULL,
  `image_url` text NOT NULL,
  `image_public_id` varchar(255) NOT NULL DEFAULT '',
  `is_available` tinyint(1) NOT NULL DEFAULT 1,
  `is_popular` tinyint(1) NOT NULL DEFAULT 0,
  `is_recommended` tinyint(1) NOT NULL DEFAULT 0,
  `stock` int(11) NOT NULL DEFAULT 0,
  `preparation_time_minutes` int(11) DEFAULT NULL,
  `deleted_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `menus`
--

INSERT INTO `menus` (`id`, `category_id`, `name`, `description`, `price`, `image_url`, `image_public_id`, `is_available`, `is_popular`, `is_recommended`, `stock`, `preparation_time_minutes`, `deleted_at`, `created_at`, `updated_at`) VALUES
('b3ed4214-3603-41bd-aff3-0bc73994bd80', 'cat-coffee', 'es kopi susu', '', 13000, 'https://static.promediateknologi.id/crop/0x0:0x0/1200x0/webp/photo/p1/587/2026/08/17/170826_CMS-3_promo-kopi-17-agustusan-3846904966.jpg', '', 1, 0, 0, 0, NULL, NULL, '2026-08-15 17:42:44', '2026-08-17 14:39:14'),
('menu-americano', 'cat-coffee', 'Americano', 'Espresso dengan air panas', 22000, 'https://images.unsplash.com/photo-1494314671902-399b18174975?auto=format&fit=crop&w=800&q=80', '', 1, 1, 1, 100, 5, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('menu-croissant', 'cat-pastry', 'Butter Croissant', 'Croissant renyah dan buttery', 22000, 'https://images.unsplash.com/photo-1541599540903-216a46ca1dc0?auto=format&fit=crop&w=800&q=80', '', 1, 1, 0, 40, 4, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('menu-latte', 'cat-coffee', 'Cafe Latte', 'Espresso dengan susu steamed', 30000, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80', '', 1, 1, 0, 80, 7, NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('menu-matcha', 'cat-noncoffee', 'Matcha Latte', 'Matcha premium dengan susu segar', 32000, 'https://res.cloudinary.com/dk11emoid/image/upload/v1786818352/cafeorder/menu/ms5potdbavybpg12on52.jpg', '', 1, 0, 1, 60, 6, NULL, '2026-08-15 17:44:57', '2026-08-17 16:21:13');

-- --------------------------------------------------------

--
-- Table structure for table `menu_ingredients`
--

CREATE TABLE `menu_ingredients` (
  `menu_id` char(36) NOT NULL,
  `ingredient_id` char(36) NOT NULL,
  `quantity` decimal(12,2) NOT NULL DEFAULT 0.00,
  `unit` varchar(20) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `menu_ingredients`
--

INSERT INTO `menu_ingredients` (`menu_id`, `ingredient_id`, `quantity`, `unit`, `created_at`, `updated_at`) VALUES
('menu-americano', 'ing-beans', 18.00, 'gram', '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('menu-croissant', 'ing-croissant', 1.00, 'pcs', '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('menu-latte', 'ing-beans', 18.00, 'gram', '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('menu-latte', 'ing-milk', 180.00, 'ml', '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('menu-matcha', 'ing-milk', 200.00, 'ml', '2026-08-17 16:21:13', '2026-08-17 16:21:13'),
('menu-matcha', 'ing-tea', 16.00, 'gram', '2026-08-17 16:21:13', '2026-08-17 16:21:13');

-- --------------------------------------------------------

--
-- Table structure for table `menu_variants`
--

CREATE TABLE `menu_variants` (
  `id` char(36) NOT NULL,
  `menu_id` char(36) NOT NULL,
  `name` varchar(120) NOT NULL,
  `type` enum('size','sugar','ice','topping') NOT NULL,
  `additional_price` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `menu_variants`
--

INSERT INTO `menu_variants` (`id`, `menu_id`, `name`, `type`, `additional_price`, `created_at`, `updated_at`) VALUES
('var-am-size-l', 'menu-americano', 'Large (16oz)', 'size', 5000, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('var-am-size-r', 'menu-americano', 'Regular (12oz)', 'size', 0, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('var-lt-size-l', 'menu-latte', 'Large (16oz)', 'size', 5000, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('var-lt-size-r', 'menu-latte', 'Regular (12oz)', 'size', 0, '2026-08-15 16:30:38', '2026-08-15 16:30:38'),
('var-mt-size-l', 'menu-matcha', 'Large (16oz)', 'size', 5000, '2026-08-15 17:44:57', '2026-08-15 17:44:57'),
('var-mt-size-r', 'menu-matcha', 'Regular (12oz)', 'size', 0, '2026-08-15 17:44:57', '2026-08-15 17:44:57');

-- --------------------------------------------------------

--
-- Table structure for table `orders`
--

CREATE TABLE `orders` (
  `id` char(36) NOT NULL,
  `order_number` varchar(40) NOT NULL,
  `table_id` char(36) NOT NULL,
  `table_number` varchar(10) NOT NULL,
  `customer_name` varchar(150) NOT NULL DEFAULT '',
  `subtotal` int(11) NOT NULL DEFAULT 0,
  `tax_rate` decimal(5,2) NOT NULL DEFAULT 0.10,
  `tax_amount` int(11) NOT NULL DEFAULT 0,
  `service_fee` int(11) NOT NULL DEFAULT 0,
  `total` int(11) NOT NULL DEFAULT 0,
  `payment_method` varchar(60) NOT NULL,
  `payment_status` varchar(30) NOT NULL DEFAULT 'Belum Bayar',
  `order_status` varchar(20) NOT NULL DEFAULT 'PENDING',
  `notes` text NOT NULL,
  `stock_deducted_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `orders`
--

INSERT INTO `orders` (`id`, `order_number`, `table_id`, `table_number`, `customer_name`, `subtotal`, `tax_rate`, `tax_amount`, `service_fee`, `total`, `payment_method`, `payment_status`, `order_status`, `notes`, `stock_deducted_at`, `completed_at`, `created_at`, `updated_at`) VALUES
('8ee55152-7eff-4dcd-a7dc-97f0f8cfba75', 'ORD-20260815-428190', 'table-02', '02', 'Tamu Meja 02', 44000, 0.10, 4400, 2200, 50600, 'QRIS', 'Lunas', 'COMPLETED', '', '2026-08-16 02:29:53', '2026-09-06 09:42:19', '2026-08-15 18:27:08', '2026-09-06 01:42:19'),
('ddaad22b-f34b-4e9b-a28b-51b0fab032ae', 'ORD-20260815-503013', 'table-01', '01', 'Test User', 22000, 0.10, 2200, 1100, 25300, 'QRIS', 'Belum Bayar', 'COMPLETED', 'Testing', '2026-08-16 00:31:43', '2026-09-06 09:42:16', '2026-08-15 16:31:43', '2026-09-06 01:42:16');

-- --------------------------------------------------------

--
-- Table structure for table `order_items`
--

CREATE TABLE `order_items` (
  `id` char(36) NOT NULL,
  `order_id` char(36) NOT NULL,
  `menu_id` char(36) NOT NULL,
  `menu_name_snapshot` varchar(150) NOT NULL,
  `menu_image_snapshot` text NOT NULL,
  `quantity` int(11) NOT NULL DEFAULT 1,
  `price` int(11) NOT NULL DEFAULT 0,
  `variants_price` int(11) NOT NULL DEFAULT 0,
  `subtotal` int(11) NOT NULL DEFAULT 0,
  `notes` text NOT NULL,
  `selected_variants_json` longtext DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `order_items`
--

INSERT INTO `order_items` (`id`, `order_id`, `menu_id`, `menu_name_snapshot`, `menu_image_snapshot`, `quantity`, `price`, `variants_price`, `subtotal`, `notes`, `selected_variants_json`, `created_at`, `updated_at`) VALUES
('6e8bf1d7-c4fb-4177-a386-40ff100d9113', 'ddaad22b-f34b-4e9b-a28b-51b0fab032ae', 'menu-americano', 'Americano', 'https://images.unsplash.com/photo-1494314671902-399b18174975?auto=format&fit=crop&w=800&q=80', 1, 22000, 0, 22000, '', '{\"size\":{\"name\":\"Regular (12oz)\",\"price\":0},\"sugar\":null,\"ice\":null,\"toppings\":[]}', '2026-08-15 16:31:43', '2026-08-15 16:31:43'),
('a23a5d7f-65b7-45f3-99a0-e9057fcfa795', '8ee55152-7eff-4dcd-a7dc-97f0f8cfba75', 'menu-americano', 'Americano', 'https://images.unsplash.com/photo-1494314671902-399b18174975?auto=format&fit=crop&w=800&q=80', 2, 22000, 0, 44000, '', '{\"size\":{\"name\":\"Regular (12oz)\",\"price\":0},\"sugar\":\"Normal Sugar (100%)\",\"ice\":\"Normal Ice\",\"toppings\":[]}', '2026-08-15 18:27:08', '2026-08-15 18:27:08');

-- --------------------------------------------------------

--
-- Table structure for table `order_item_variants`
--

CREATE TABLE `order_item_variants` (
  `id` char(36) NOT NULL,
  `order_item_id` char(36) NOT NULL,
  `variant_name` varchar(120) NOT NULL,
  `variant_type` enum('size','sugar','ice','topping') NOT NULL,
  `additional_price` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `order_item_variants`
--

INSERT INTO `order_item_variants` (`id`, `order_item_id`, `variant_name`, `variant_type`, `additional_price`, `created_at`, `updated_at`) VALUES
('05d04e15-f7e0-49e8-8b81-a0bfbbfcdae4', '6e8bf1d7-c4fb-4177-a386-40ff100d9113', 'Regular (12oz)', 'size', 0, '2026-08-15 16:31:43', '2026-08-15 16:31:43'),
('2c3636e0-538d-4004-8928-620a3e4d6d59', 'a23a5d7f-65b7-45f3-99a0-e9057fcfa795', 'Regular (12oz)', 'size', 0, '2026-08-15 18:27:08', '2026-08-15 18:27:08');

-- --------------------------------------------------------

--
-- Table structure for table `payments`
--

CREATE TABLE `payments` (
  `id` char(36) NOT NULL,
  `order_id` char(36) NOT NULL,
  `amount` int(11) NOT NULL DEFAULT 0,
  `payment_method` varchar(60) NOT NULL,
  `payment_status` varchar(30) NOT NULL,
  `reference_number` varchar(120) NOT NULL DEFAULT '',
  `paid_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `payments`
--

INSERT INTO `payments` (`id`, `order_id`, `amount`, `payment_method`, `payment_status`, `reference_number`, `paid_at`, `created_at`, `updated_at`) VALUES
('8d0aee92-c1c7-4471-86eb-2e9164cc5720', '8ee55152-7eff-4dcd-a7dc-97f0f8cfba75', 50600, 'QRIS', 'Lunas', '', '2026-08-16 02:32:00', '2026-08-15 18:27:08', '2026-08-15 18:32:00'),
('f66ec2a4-bee4-43d4-9536-38de25cc98b4', 'ddaad22b-f34b-4e9b-a28b-51b0fab032ae', 25300, 'QRIS', 'Belum Bayar', '', NULL, '2026-08-15 16:31:43', '2026-08-15 16:31:43');

-- --------------------------------------------------------

--
-- Table structure for table `promos`
--

CREATE TABLE `promos` (
  `id` tinyint(3) UNSIGNED NOT NULL,
  `label` varchar(100) NOT NULL DEFAULT '',
  `title` varchar(255) NOT NULL DEFAULT '',
  `subtitle` varchar(255) NOT NULL DEFAULT '',
  `image_url` text NOT NULL DEFAULT '',
  `video_url` text DEFAULT NULL,
  `media_type` enum('image','video') NOT NULL DEFAULT 'image',
  `image_public_id` varchar(255) NOT NULL DEFAULT '',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `theme` enum('dark','light') NOT NULL DEFAULT 'dark',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `promos`
--

INSERT INTO `promos`
(`id`, `label`, `title`, `subtitle`, `image_url`,
 `video_url`, `media_type`, `image_public_id`,
 `is_active`, `theme`)
VALUES
(1, 'Special Coffee Hour',
'Diskon 20% Minuman Es Kopi Susu',
'Setiap hari jam 14:00 - 17:00 WIB',
'', NULL, 'image', '', 1, 'dark'),

(2, 'Combo Artisan Hemat',
'Kopi Aren + Butter Croissant',
'Hemat Rp 10.000 (Hanya Rp 38.000)',
'',
'https://res.cloudinary.com/dk11emoid/video/upload/v1788660382/cafeorder/promos/eda7hpefh2umdjqrzkns.mp4',
'video',
'cafeorder/promos/eda7hpefh2umdjqrzkns',
1, 'light');

-- --------------------------------------------------------

--
-- Table structure for table `settings`
--

CREATE TABLE `settings` (
  `id` tinyint(3) UNSIGNED NOT NULL,
  `cafe_name` varchar(150) NOT NULL,
  `tagline` varchar(255) NOT NULL,
  `address` varchar(255) NOT NULL,
  `phone_number` varchar(50) NOT NULL,
  `wifi_ssid` varchar(120) NOT NULL,
  `wifi_password` varchar(120) NOT NULL,
  `tax_percent` decimal(5,2) NOT NULL DEFAULT 10.00,
  `service_fee_percent` decimal(5,2) NOT NULL DEFAULT 5.00,
  `currency` varchar(10) NOT NULL DEFAULT 'IDR',
  `auto_deduct_stock` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `settings`
--

INSERT INTO `settings` (`id`, `cafe_name`, `tagline`, `address`, `phone_number`, `wifi_ssid`, `wifi_password`, `tax_percent`, `service_fee_percent`, `currency`, `auto_deduct_stock`, `created_at`, `updated_at`) VALUES
(1, 'CafeOrder', 'Smart QR Cafe Menu & Ordering System', 'Jl. Demo No. 1', '0812-3456-7890', 'CafeOrder-WiFi', 'cafepass123', 10.00, 5.00, 'IDR', 1, '2026-08-15 16:30:38', '2026-08-15 16:30:38');

-- --------------------------------------------------------

--
-- Table structure for table `tables`
--

CREATE TABLE `tables` (
  `id` char(36) NOT NULL,
  `table_number` varchar(10) NOT NULL,
  `qr_code_url` text NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `capacity` int(11) NOT NULL DEFAULT 4,
  `location` varchar(120) NOT NULL DEFAULT '',
  `status` varchar(20) NOT NULL DEFAULT 'Kosong',
  `deleted_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `tables`
--

INSERT INTO `tables` (`id`, `table_number`, `qr_code_url`, `is_active`, `capacity`, `location`, `status`, `deleted_at`, `created_at`, `updated_at`) VALUES
('table-01', '01', 'http://localhost:5173/menu?table=01', 1, 2, 'Indoor', 'Kosong', NULL, '2026-08-15 16:30:38', '2026-09-06 01:42:16'),
('table-02', '02', 'http://localhost:5173/menu?table=02', 1, 4, 'Window', 'Kosong', NULL, '2026-08-15 16:30:38', '2026-09-06 01:42:19'),
('table-03', '03', 'http://localhost:5173/menu?table=03', 1, 4, 'Outdoor', 'Kosong', NULL, '2026-08-15 16:30:38', '2026-08-15 16:30:38');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` char(36) NOT NULL,
  `name` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('admin','cashier') NOT NULL DEFAULT 'cashier',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `name`, `email`, `password_hash`, `role`, `created_at`, `updated_at`) VALUES
('user-admin', 'Cafe Admin', 'admincafeorder@gmail.com', '$2a$10$i4w/OA5FK2zUBVjZxO0zCuKLsEKBb0H4t1WiN5GHsmU8d2c9CTSsS', 'admin', '2026-08-15 16:30:38', '2026-09-06 01:41:17'),
('user-cashier', 'Cafe Cashier', 'casircafeorder@gmail.com', '$2a$10$XUVnt4RmsIgl3vZ/.vWjMuyk/bWuTjjnAy3cxuF/pEhbpcDQZld3i', 'cashier', '2026-08-15 16:30:38', '2026-11-26 06:39:25');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `categories`
--
ALTER TABLE `categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `slug` (`slug`),
  ADD KEY `idx_categories_order` (`display_order`),
  ADD KEY `idx_categories_deleted` (`deleted_at`);

--
-- Indexes for table `ingredients`
--
ALTER TABLE `ingredients`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`),
  ADD KEY `idx_ingredients_stock` (`stock`),
  ADD KEY `idx_ingredients_deleted` (`deleted_at`);

--
-- Indexes for table `menus`
--
ALTER TABLE `menus`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_menus_category` (`category_id`),
  ADD KEY `idx_menus_available` (`is_available`),
  ADD KEY `idx_menus_deleted` (`deleted_at`);

--
-- Indexes for table `menu_ingredients`
--
ALTER TABLE `menu_ingredients`
  ADD PRIMARY KEY (`menu_id`,`ingredient_id`),
  ADD KEY `ingredient_id` (`ingredient_id`);

--
-- Indexes for table `menu_variants`
--
ALTER TABLE `menu_variants`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_menu_variants_menu` (`menu_id`),
  ADD KEY `idx_menu_variants_type` (`type`);

--
-- Indexes for table `orders`
--
ALTER TABLE `orders`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `order_number` (`order_number`),
  ADD KEY `idx_orders_number` (`order_number`),
  ADD KEY `idx_orders_status` (`order_status`),
  ADD KEY `idx_orders_created` (`created_at`),
  ADD KEY `idx_orders_table` (`table_id`),
  ADD KEY `idx_orders_created_at` (`created_at`);

--
-- Indexes for table `order_items`
--
ALTER TABLE `order_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_order_items_order` (`order_id`),
  ADD KEY `idx_order_items_menu` (`menu_id`);

--
-- Indexes for table `order_item_variants`
--
ALTER TABLE `order_item_variants`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_order_item_variants_item` (`order_item_id`);

--
-- Indexes for table `payments`
--
ALTER TABLE `payments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `order_id` (`order_id`);

--
-- Indexes for table `promos`
--
ALTER TABLE `promos`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `settings`
--
ALTER TABLE `settings`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `tables`
--
ALTER TABLE `tables`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `table_number` (`table_number`),
  ADD KEY `idx_tables_number` (`table_number`),
  ADD KEY `idx_tables_deleted` (`deleted_at`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Constraints for dumped tables
--

--
-- Constraints for table `menus`
--
ALTER TABLE `menus`
  ADD CONSTRAINT `menus_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `menu_ingredients`
--
ALTER TABLE `menu_ingredients`
  ADD CONSTRAINT `menu_ingredients_ibfk_1` FOREIGN KEY (`menu_id`) REFERENCES `menus` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `menu_ingredients_ibfk_2` FOREIGN KEY (`ingredient_id`) REFERENCES `ingredients` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `menu_variants`
--
ALTER TABLE `menu_variants`
  ADD CONSTRAINT `menu_variants_ibfk_1` FOREIGN KEY (`menu_id`) REFERENCES `menus` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `orders`
--
ALTER TABLE `orders`
  ADD CONSTRAINT `orders_ibfk_1` FOREIGN KEY (`table_id`) REFERENCES `tables` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `order_items`
--
ALTER TABLE `order_items`
  ADD CONSTRAINT `order_items_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `order_items_ibfk_2` FOREIGN KEY (`menu_id`) REFERENCES `menus` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `order_item_variants`
--
ALTER TABLE `order_item_variants`
  ADD CONSTRAINT `order_item_variants_ibfk_1` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `payments`
--
ALTER TABLE `payments`
  ADD CONSTRAINT `payments_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

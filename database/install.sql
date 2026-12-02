-- PASAKJA database for a new server (for example InfinityFree through phpMyAdmin).
-- Import this file into the empty database the host created for you; it does not create
-- or choose a database itself. It creates every table and adds the starting settings:
-- sample fares (marked as samples until an admin saves the town's real fares), discounts,
-- tricycle colors, the way-back window, and empty emergency-number slots for each town.
-- No accounts are included: sign up on the site, then make yourself admin (see DEPLOY_INFINITYFREE.md).
-- Built from the database after all migrations up to 20261126_valid_ids.sql.


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `admin_activity_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `actor_id` bigint(20) unsigned DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `entity_type` varchar(40) NOT NULL,
  `entity_id` bigint(20) unsigned DEFAULT NULL,
  `details_json` longtext DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `admin_activity_actor_fk` (`actor_id`),
  KEY `admin_activity_created` (`created_at`),
  CONSTRAINT `admin_activity_actor_fk` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `api_tokens` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `token_hash` char(64) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `revoked_at` timestamp NULL DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `api_tokens_hash_unique` (`token_hash`),
  KEY `api_tokens_user_expiry` (`user_id`,`expires_at`),
  CONSTRAINT `api_tokens_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `auth_attempts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `kind` varchar(20) NOT NULL,
  `identifier` varchar(190) NOT NULL,
  `ip` varchar(45) NOT NULL,
  `succeeded` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `auth_attempts_identifier` (`kind`,`identifier`,`created_at`),
  KEY `auth_attempts_ip` (`kind`,`ip`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `community_alerts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `municipality` varchar(80) DEFAULT NULL,
  `type` varchar(20) NOT NULL,
  `title` varchar(120) NOT NULL,
  `message` varchar(500) NOT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `removed_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `community_alerts_town_created` (`municipality`,`created_at`),
  KEY `community_alerts_author_fk` (`created_by`),
  CONSTRAINT `community_alerts_author_fk` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `dispatch_settings` (
  `id` tinyint(3) unsigned NOT NULL,
  `return_window_minutes` smallint(5) unsigned NOT NULL DEFAULT 45,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `driver_locations` (
  `driver_id` bigint(20) unsigned NOT NULL,
  `latitude` decimal(10,7) NOT NULL,
  `longitude` decimal(10,7) NOT NULL,
  `heading` decimal(6,2) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`driver_id`),
  CONSTRAINT `driver_locations_user_fk` FOREIGN KEY (`driver_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `driver_profiles` (
  `user_id` bigint(20) unsigned NOT NULL,
  `plate_number` varchar(32) NOT NULL,
  `body_number` varchar(32) NOT NULL,
  `license_number` varchar(64) NOT NULL,
  `id_type` varchar(30) DEFAULT NULL,
  `franchise_town` varchar(40) DEFAULT NULL,
  `vehicle_type` varchar(40) DEFAULT NULL,
  `id_photo_data` mediumtext DEFAULT NULL,
  `id_photo_uploaded_at` timestamp NULL DEFAULT NULL,
  `verification_status` enum('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `last_lat` decimal(10,7) DEFAULT NULL,
  `last_lng` decimal(10,7) DEFAULT NULL,
  `last_heading` decimal(6,2) DEFAULT NULL,
  `last_accuracy` decimal(8,2) DEFAULT NULL,
  `last_seen_at` timestamp(3) NULL DEFAULT NULL,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `driver_profiles_plate_unique` (`plate_number`),
  CONSTRAINT `driver_profiles_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `emergency_contacts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `municipality` varchar(80) NOT NULL,
  `service` varchar(32) NOT NULL,
  `label` varchar(120) NOT NULL,
  `phone` varchar(40) DEFAULT NULL,
  `is_placeholder` tinyint(1) NOT NULL DEFAULT 1,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `emergency_contacts_town_service` (`municipality`,`service`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `fare_settings` (
  `id` tinyint(3) unsigned NOT NULL,
  `student_discount_percent` decimal(5,2) NOT NULL DEFAULT 20.00,
  `senior_discount_percent` decimal(5,2) NOT NULL DEFAULT 20.00,
  `pwd_discount_percent` decimal(5,2) NOT NULL DEFAULT 20.00,
  `special_ride_types` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`special_ride_types`)),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `intertown_fares` (
  `origin_municipality` varchar(80) NOT NULL,
  `destination_municipality` varchar(80) NOT NULL,
  `fixed_fare` decimal(10,2) NOT NULL,
  `is_placeholder` tinyint(1) NOT NULL DEFAULT 1,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`origin_municipality`,`destination_municipality`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `municipality_fares` (
  `municipality` varchar(80) NOT NULL,
  `base_fare` decimal(10,2) NOT NULL,
  `included_km` decimal(8,2) NOT NULL,
  `per_km_rate` decimal(10,2) NOT NULL,
  `special_trip_multiplier` decimal(5,2) NOT NULL DEFAULT 1.00,
  `is_placeholder` tinyint(1) NOT NULL DEFAULT 1,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`municipality`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `type` varchar(40) NOT NULL,
  `title` varchar(160) NOT NULL,
  `message` varchar(500) NOT NULL,
  `reference_id` bigint(20) unsigned DEFAULT NULL,
  `read_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `notifications_user_created` (`user_id`,`created_at`),
  CONSTRAINT `notifications_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `password_reset_requests` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `status` enum('pending','resolved','dismissed') NOT NULL DEFAULT 'pending',
  `requested_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `resolved_at` timestamp NULL DEFAULT NULL,
  `resolved_by` bigint(20) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `password_reset_status` (`status`,`requested_at`),
  KEY `password_reset_user` (`user_id`,`requested_at`),
  KEY `password_reset_admin_fk` (`resolved_by`),
  CONSTRAINT `password_reset_admin_fk` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `password_reset_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `place_name_cache` (
  `cache_key` char(64) NOT NULL,
  `label` varchar(190) DEFAULT NULL,
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`cache_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `push_subscriptions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `endpoint` text NOT NULL,
  `endpoint_hash` char(64) NOT NULL,
  `p256dh` varchar(255) NOT NULL,
  `auth_secret` varchar(64) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `last_sent_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `push_subscriptions_endpoint` (`endpoint_hash`),
  KEY `push_subscriptions_user` (`user_id`),
  CONSTRAINT `push_subscriptions_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `ride_driver_declines` (
  `ride_id` bigint(20) unsigned NOT NULL,
  `driver_id` bigint(20) unsigned NOT NULL,
  `declined_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`ride_id`,`driver_id`),
  KEY `ride_declines_driver_fk` (`driver_id`),
  CONSTRAINT `ride_declines_driver_fk` FOREIGN KEY (`driver_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ride_declines_ride_fk` FOREIGN KEY (`ride_id`) REFERENCES `rides` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `ride_locations` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `ride_id` bigint(20) unsigned NOT NULL,
  `driver_id` bigint(20) unsigned NOT NULL,
  `latitude` decimal(10,7) NOT NULL,
  `longitude` decimal(10,7) NOT NULL,
  `heading` decimal(6,2) DEFAULT NULL,
  `accuracy` decimal(8,2) DEFAULT NULL,
  `recorded_at` timestamp(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `ride_locations_driver_fk` (`driver_id`),
  KEY `ride_locations_ride_recorded` (`ride_id`,`recorded_at`),
  CONSTRAINT `ride_locations_driver_fk` FOREIGN KEY (`driver_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ride_locations_ride_fk` FOREIGN KEY (`ride_id`) REFERENCES `rides` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `ride_ratings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `ride_id` bigint(20) unsigned NOT NULL,
  `passenger_id` bigint(20) unsigned NOT NULL,
  `driver_id` bigint(20) unsigned NOT NULL,
  `stars` tinyint(3) unsigned NOT NULL,
  `comment` varchar(1000) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `ride_ratings_ride_unique` (`ride_id`),
  KEY `ride_ratings_passenger_fk` (`passenger_id`),
  KEY `ride_ratings_driver_fk` (`driver_id`),
  CONSTRAINT `ride_ratings_driver_fk` FOREIGN KEY (`driver_id`) REFERENCES `users` (`id`),
  CONSTRAINT `ride_ratings_passenger_fk` FOREIGN KEY (`passenger_id`) REFERENCES `users` (`id`),
  CONSTRAINT `ride_ratings_ride_fk` FOREIGN KEY (`ride_id`) REFERENCES `rides` (`id`),
  CONSTRAINT `ride_ratings_stars_check` CHECK (`stars` between 1 and 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `ride_route_state` (
  `ride_id` bigint(20) unsigned NOT NULL,
  `origin_lat` decimal(10,7) NOT NULL,
  `origin_lng` decimal(10,7) NOT NULL,
  `target_lat` decimal(10,7) NOT NULL,
  `target_lng` decimal(10,7) NOT NULL,
  `geometry_json` longtext NOT NULL,
  `distance_m` decimal(12,2) NOT NULL,
  `duration_s` decimal(12,2) NOT NULL,
  `fallback` tinyint(1) NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`ride_id`),
  CONSTRAINT `ride_route_state_fk` FOREIGN KEY (`ride_id`) REFERENCES `rides` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `ride_share_tokens` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `ride_id` bigint(20) unsigned NOT NULL,
  `created_by` bigint(20) unsigned NOT NULL,
  `token_hash` char(64) NOT NULL,
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `revoked_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `ride_share_token_hash` (`token_hash`),
  KEY `ride_share_creator_fk` (`created_by`),
  KEY `ride_share_ride_expiry` (`ride_id`,`expires_at`),
  CONSTRAINT `ride_share_creator_fk` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`),
  CONSTRAINT `ride_share_ride_fk` FOREIGN KEY (`ride_id`) REFERENCES `rides` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `ride_status_events` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `ride_id` bigint(20) unsigned NOT NULL,
  `actor_id` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(24) NOT NULL,
  `note` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `ride_events_actor_fk` (`actor_id`),
  KEY `ride_events_ride_created` (`ride_id`,`created_at`),
  CONSTRAINT `ride_events_actor_fk` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `ride_events_ride_fk` FOREIGN KEY (`ride_id`) REFERENCES `rides` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `rides` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `passenger_id` bigint(20) unsigned NOT NULL,
  `driver_id` bigint(20) unsigned DEFAULT NULL,
  `pickup_label` varchar(255) NOT NULL,
  `pickup_lat` decimal(10,7) DEFAULT NULL,
  `pickup_lng` decimal(10,7) DEFAULT NULL,
  `destination_label` varchar(255) NOT NULL,
  `destination_lat` decimal(10,7) DEFAULT NULL,
  `destination_lng` decimal(10,7) DEFAULT NULL,
  `municipality` varchar(80) NOT NULL,
  `destination_municipality` varchar(80) DEFAULT NULL,
  `ride_type` enum('regular','pakyaw','padala','scheduled','group') NOT NULL DEFAULT 'regular',
  `discount_type` enum('none','student','senior','pwd') NOT NULL DEFAULT 'none',
  `note` varchar(500) DEFAULT NULL,
  `fare` decimal(10,2) DEFAULT NULL,
  `distance_km` decimal(8,2) DEFAULT NULL,
  `status` enum('finding','accepted','arriving','in_progress','completed','cancelled','declined') NOT NULL DEFAULT 'finding',
  `requested_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `accepted_at` timestamp NULL DEFAULT NULL,
  `completed_at` timestamp NULL DEFAULT NULL,
  `cancelled_at` timestamp NULL DEFAULT NULL,
  `distance_method` enum('road','haversine_fallback') DEFAULT NULL,
  `estimated_fare` decimal(10,2) DEFAULT NULL,
  `final_fare` decimal(10,2) DEFAULT NULL,
  `fare_distance_km` decimal(8,2) DEFAULT NULL,
  `fare_breakdown_json` longtext DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `rides_status_requested` (`status`,`requested_at`),
  KEY `rides_passenger_requested` (`passenger_id`,`requested_at`),
  KEY `rides_driver_status` (`driver_id`,`status`),
  CONSTRAINT `rides_driver_fk` FOREIGN KEY (`driver_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `rides_passenger_fk` FOREIGN KEY (`passenger_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `route_cache` (
  `cache_key` char(64) NOT NULL,
  `geometry_json` longtext NOT NULL,
  `distance_m` decimal(12,2) NOT NULL,
  `duration_s` decimal(12,2) NOT NULL,
  `fallback` tinyint(1) NOT NULL,
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`cache_key`),
  KEY `route_cache_expiry` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `sos_events` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `ride_id` bigint(20) unsigned DEFAULT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `role` enum('passenger','driver') NOT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `status` enum('active','resolved') NOT NULL DEFAULT 'active',
  `note` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `resolved_at` timestamp NULL DEFAULT NULL,
  `resolved_by` bigint(20) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `sos_ride_fk` (`ride_id`),
  KEY `sos_resolved_by_fk` (`resolved_by`),
  KEY `sos_status_created` (`status`,`created_at`),
  KEY `sos_user_created` (`user_id`,`created_at`),
  CONSTRAINT `sos_resolved_by_fk` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `sos_ride_fk` FOREIGN KEY (`ride_id`) REFERENCES `rides` (`id`) ON DELETE SET NULL,
  CONSTRAINT `sos_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `town_settings` (
  `municipality` varchar(40) NOT NULL,
  `tricycle_color` varchar(20) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`municipality`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE IF NOT EXISTS `users` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `full_name` varchar(120) NOT NULL,
  `phone` varchar(24) NOT NULL,
  `email` varchar(190) DEFAULT NULL,
  `municipality` varchar(80) DEFAULT NULL,
  `avatar_data` mediumtext DEFAULT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('passenger','driver','admin') NOT NULL DEFAULT 'passenger',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `suspended_at` timestamp NULL DEFAULT NULL,
  `suspension_reason` varchar(255) DEFAULT NULL,
  `terms_accepted_at` timestamp NULL DEFAULT NULL,
  `terms_version` varchar(20) DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_phone_unique` (`phone`),
  UNIQUE KEY `users_email_unique` (`email`),
  KEY `users_role_active` (`role`,`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;


-- Starting settings

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

/*!40000 ALTER TABLE `municipality_fares` DISABLE KEYS */;
INSERT  IGNORE INTO `municipality_fares` (`municipality`, `base_fare`, `included_km`, `per_km_rate`, `special_trip_multiplier`, `is_placeholder`, `updated_at`) VALUES ('Cantilan',30.00,1.00,5.00,1.25,1,'2026-10-29 05:47:48'),('Carmen',30.00,1.00,5.00,1.25,1,'2026-10-29 05:47:48'),('Carrascal',30.00,1.00,5.00,1.25,1,'2026-10-29 05:47:48'),('Lanuza',30.00,1.00,5.00,1.25,1,'2026-10-29 05:47:48'),('Madrid',30.00,1.00,5.00,1.25,1,'2026-10-29 05:47:48');
/*!40000 ALTER TABLE `municipality_fares` ENABLE KEYS */;

/*!40000 ALTER TABLE `intertown_fares` DISABLE KEYS */;
INSERT  IGNORE INTO `intertown_fares` (`origin_municipality`, `destination_municipality`, `fixed_fare`, `is_placeholder`, `updated_at`) VALUES ('Cantilan','Carmen',55.00,1,'2026-10-29 05:47:48'),('Cantilan','Madrid',30.00,1,'2026-10-29 05:47:48'),('Carmen','Lanuza',40.00,1,'2026-10-29 05:47:48'),('Carrascal','Cantilan',35.00,1,'2026-10-29 05:47:48'),('Carrascal','Lanuza',120.00,1,'2026-10-29 05:47:48'),('Madrid','Carmen',35.00,1,'2026-10-29 05:47:48');
/*!40000 ALTER TABLE `intertown_fares` ENABLE KEYS */;

/*!40000 ALTER TABLE `fare_settings` DISABLE KEYS */;
INSERT  IGNORE INTO `fare_settings` (`id`, `student_discount_percent`, `senior_discount_percent`, `pwd_discount_percent`, `special_ride_types`, `updated_at`) VALUES (1,20.00,20.00,20.00,'[\"pakyaw\"]','2026-10-29 05:47:48');
/*!40000 ALTER TABLE `fare_settings` ENABLE KEYS */;

/*!40000 ALTER TABLE `town_settings` DISABLE KEYS */;
INSERT  IGNORE INTO `town_settings` (`municipality`, `tricycle_color`, `updated_at`) VALUES ('Cantilan','orange','2026-11-25 15:35:48'),('Carmen','pink','2026-11-25 15:35:48'),('Carrascal','blue','2026-11-25 15:35:48'),('Lanuza','yellow','2026-11-25 15:35:48'),('Madrid','blue','2026-11-25 15:35:48');
/*!40000 ALTER TABLE `town_settings` ENABLE KEYS */;

/*!40000 ALTER TABLE `dispatch_settings` DISABLE KEYS */;
INSERT  IGNORE INTO `dispatch_settings` (`id`, `return_window_minutes`, `updated_at`) VALUES (1,45,'2026-11-25 15:35:48');
/*!40000 ALTER TABLE `dispatch_settings` ENABLE KEYS */;

/*!40000 ALTER TABLE `emergency_contacts` DISABLE KEYS */;
INSERT  IGNORE INTO `emergency_contacts` (`id`, `municipality`, `service`, `label`, `phone`, `is_placeholder`, `updated_at`) VALUES (1,'Carrascal','pnp','PNP','0939-917-3646',0,'2026-10-07 22:48:20'),(2,'Carrascal','mdrrmo','MDRRMO','0930-345-9034',0,'2026-10-07 22:48:20'),(3,'Carrascal','hospital','RHU (Rural Health Unit)','0950-065-0664',0,'2026-10-07 22:48:20'),(4,'Cantilan','pnp','PNP','0939-902-3995',0,'2026-10-07 22:48:20'),(5,'Cantilan','mdrrmo','Rescue','0948-583-8822',0,'2026-10-07 22:48:20'),(6,'Cantilan','hospital','MHO (Municipal Health Office)','0917-156-3173',0,'2026-10-07 22:48:20'),(7,'Madrid','pnp','PNP','0939-917-3673',0,'2026-10-07 22:48:20'),(8,'Madrid','mdrrmo','MDRRMO','0912-598-8884',0,'2026-10-07 22:48:20'),(9,'Madrid','hospital','Madrid District Hospital','0907-366-1160',0,'2026-10-07 22:48:20'),(10,'Carmen','pnp','PNP','0998-598-7363',0,'2026-10-07 22:48:20'),(11,'Carmen','mdrrmo','MDRRMO','0985-099-7983',0,'2026-10-07 22:48:20'),(12,'Carmen','hospital','Ambulance','0912-961-8139',0,'2026-10-07 22:48:20'),(13,'Lanuza','pnp','PNP','0939-917-3645',0,'2026-10-07 22:48:20'),(14,'Lanuza','mdrrmo','MDRRMO Rescue','0963-121-4877',0,'2026-10-07 22:48:20'),(15,'Lanuza','hospital','RHU (Rural Health Unit)','0927-529-0190',0,'2026-10-07 22:48:20');
/*!40000 ALTER TABLE `emergency_contacts` ENABLE KEYS */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;


-- PASAKJA: town franchise rules. Each tricycle is franchised by one municipality and
-- painted that town's color; a booking goes to drivers of the pickup town, and a driver
-- whose last trip ended in another town may, for a while, take passengers there who are
-- going to the driver's own town (the way back). See docs/TOWN_RULES.md.
-- Additive and safe to re-run on MariaDB 10.4+.

ALTER TABLE driver_profiles
  -- The municipality whose franchise the tricycle runs under.
  ADD COLUMN IF NOT EXISTS franchise_town VARCHAR(40) NULL AFTER toda_name,
  -- TODA membership is optional; the franchise town is what matters.
  MODIFY toda_name VARCHAR(120) NULL;

-- Existing drivers: their home town is the best available guess for the franchise town.
UPDATE driver_profiles dp JOIN users u ON u.id = dp.user_id
  SET dp.franchise_town = u.municipality
  WHERE dp.franchise_town IS NULL AND u.municipality IS NOT NULL;

ALTER TABLE rides
  -- Town of the destination pin (the pickup town is in rides.municipality).
  ADD COLUMN IF NOT EXISTS destination_municipality VARCHAR(80) NULL AFTER municipality;

UPDATE rides
  SET destination_municipality = JSON_UNQUOTE(JSON_EXTRACT(fare_breakdown_json, '$.destination_municipality'))
  WHERE destination_municipality IS NULL AND fare_breakdown_json IS NOT NULL;

-- Tricycle color of each town, shown to passengers so they recognise their ride.
-- NULL until an admin confirms it (Carmen's color isn't known yet).
CREATE TABLE IF NOT EXISTS town_settings (
  municipality VARCHAR(40) NOT NULL,
  tricycle_color VARCHAR(20) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (municipality)
) ENGINE=InnoDB;

INSERT IGNORE INTO town_settings (municipality, tricycle_color) VALUES
  ('Carrascal', 'blue'),
  ('Cantilan', 'orange'),
  ('Madrid', 'blue'),
  ('Carmen', NULL),
  ('Lanuza', 'yellow');

-- How long after a drop-off in another town a driver may take way-back passengers there.
CREATE TABLE IF NOT EXISTS dispatch_settings (
  id TINYINT UNSIGNED NOT NULL,
  return_window_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 45,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

INSERT IGNORE INTO dispatch_settings (id, return_window_minutes) VALUES (1, 45);

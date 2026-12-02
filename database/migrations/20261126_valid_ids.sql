-- PASAKJA: drivers belong to different organizations (or none), so PASAKJA no longer asks
-- for a TODA. Instead a driver uploads any valid government ID and says which kind it is
-- (api/features_service.php VALID_ID_TYPES). Safe to re-run on MariaDB 10.4+.

ALTER TABLE driver_profiles
  DROP COLUMN IF EXISTS toda_name,
  -- e.g. 'national_id', 'philhealth', 'drivers_license'; the photo is in id_photo_data.
  ADD COLUMN IF NOT EXISTS id_type VARCHAR(30) NULL AFTER license_number;

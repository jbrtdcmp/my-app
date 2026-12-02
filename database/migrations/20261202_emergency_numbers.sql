-- Emergency numbers for the SOS screen, from the hotline lists published by each municipality
-- (photos shared by the team on 2026-12-02). Each town has three slots: PNP, MDRRMO and a health or
-- ambulance line. One number per slot, because the app turns it into a "Call" link.
-- Run once in phpMyAdmin (SQL tab) on the live database; safe to run again.

UPDATE emergency_contacts SET label = 'PNP', phone = '0939-917-3646', is_placeholder = 0 WHERE municipality = 'Carrascal' AND service = 'pnp';
UPDATE emergency_contacts SET label = 'MDRRMO', phone = '0930-345-9034', is_placeholder = 0 WHERE municipality = 'Carrascal' AND service = 'mdrrmo';
UPDATE emergency_contacts SET label = 'RHU (Rural Health Unit)', phone = '0950-065-0664', is_placeholder = 0 WHERE municipality = 'Carrascal' AND service = 'hospital';

UPDATE emergency_contacts SET label = 'PNP', phone = '0939-902-3995', is_placeholder = 0 WHERE municipality = 'Cantilan' AND service = 'pnp';
UPDATE emergency_contacts SET label = 'Rescue', phone = '0948-583-8822', is_placeholder = 0 WHERE municipality = 'Cantilan' AND service = 'mdrrmo';
UPDATE emergency_contacts SET label = 'MHO (Municipal Health Office)', phone = '0917-156-3173', is_placeholder = 0 WHERE municipality = 'Cantilan' AND service = 'hospital';

UPDATE emergency_contacts SET label = 'PNP', phone = '0939-917-3673', is_placeholder = 0 WHERE municipality = 'Madrid' AND service = 'pnp';
UPDATE emergency_contacts SET label = 'MDRRMO', phone = '0912-598-8884', is_placeholder = 0 WHERE municipality = 'Madrid' AND service = 'mdrrmo';
UPDATE emergency_contacts SET label = 'Madrid District Hospital', phone = '0907-366-1160', is_placeholder = 0 WHERE municipality = 'Madrid' AND service = 'hospital';

UPDATE emergency_contacts SET label = 'PNP', phone = '0998-598-7363', is_placeholder = 0 WHERE municipality = 'Carmen' AND service = 'pnp';
UPDATE emergency_contacts SET label = 'MDRRMO', phone = '0985-099-7983', is_placeholder = 0 WHERE municipality = 'Carmen' AND service = 'mdrrmo';
UPDATE emergency_contacts SET label = 'Ambulance', phone = '0912-961-8139', is_placeholder = 0 WHERE municipality = 'Carmen' AND service = 'hospital';

UPDATE emergency_contacts SET label = 'PNP', phone = '0939-917-3645', is_placeholder = 0 WHERE municipality = 'Lanuza' AND service = 'pnp';
UPDATE emergency_contacts SET label = 'MDRRMO Rescue', phone = '0963-121-4877', is_placeholder = 0 WHERE municipality = 'Lanuza' AND service = 'mdrrmo';
UPDATE emergency_contacts SET label = 'RHU (Rural Health Unit)', phone = '0927-529-0190', is_placeholder = 0 WHERE municipality = 'Lanuza' AND service = 'hospital';

-- Check: all 15 rows should show a phone number and is_placeholder = 0.
SELECT municipality, service, label, phone, is_placeholder FROM emergency_contacts ORDER BY municipality, FIELD(service, 'pnp', 'mdrrmo', 'hospital');

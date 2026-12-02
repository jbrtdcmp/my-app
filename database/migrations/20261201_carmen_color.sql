-- Carmen's tricycles are pink (reported by the team on 2026-12-01; still to confirm with the LGU).
-- Fills the color only where an admin has not set one, so a color chosen in the Dashboard is kept.
UPDATE town_settings SET tricycle_color = 'pink' WHERE municipality = 'Carmen' AND tricycle_color IS NULL;

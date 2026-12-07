-- Remove governorate labels from existing ride locations.
-- Requires MySQL 8+ or MariaDB 10.0.5+ for REGEXP_REPLACE.
UPDATE rides
SET start_name = TRIM(REGEXP_REPLACE(
      REGEXP_REPLACE(REPLACE(start_name, 'ولاية', ''), '(Gouvernorat|Governorate)', ''),
      '[[:space:]]+', ' '
    )),
    end_name = TRIM(REGEXP_REPLACE(
      REGEXP_REPLACE(REPLACE(end_name, 'ولاية', ''), '(Gouvernorat|Governorate)', ''),
      '[[:space:]]+', ' '
    ))
WHERE start_name REGEXP '(Gouvernorat|Governorate)'
   OR end_name REGEXP '(Gouvernorat|Governorate)'
   OR LOCATE('ولاية', start_name) > 0
   OR LOCATE('ولاية', end_name) > 0;

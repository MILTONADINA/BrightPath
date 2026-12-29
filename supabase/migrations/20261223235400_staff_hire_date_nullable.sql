-- Feature 17 D17-HIRE-004 (PROVISIONAL, ledger BM-070): a staff record created
-- from an existing member carries no hire date. The first-school data class does
-- not admit one and nothing may invent it.
-- Relaxes one column constraint only. No row, table, policy or privilege changes.
-- Restore path: forward recovery. Disable the hire route. The constraint can be
-- set again only after every row with an empty hire date holds a date a school
-- supplied; no date is filled in by a script.
BEGIN;

ALTER TABLE public.staff ALTER COLUMN hire_date DROP NOT NULL;

COMMIT;

-- Clinic visits: add an explicit disposition `status`.
--
-- The nurse "Log Clinic Visit" workflow tracks a 4-way disposition
-- (observation / discharged / admitted / referred) that the existing
-- columns can't represent unambiguously — `return_to_class` (bool) +
-- `referred_to` (text) cannot distinguish "observation" from "admitted"
-- (both keep the student out of class with no referral). A dedicated,
-- constrained `status` column captures it cleanly and round-trips to the UI.
--
-- Additive + safe: NOT NULL with a default, and the table is small/new.

ALTER TABLE public.clinic_visits
  ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'observation';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'clinic_visits_status_check'
  ) THEN
    ALTER TABLE public.clinic_visits
      ADD CONSTRAINT clinic_visits_status_check
      CHECK (status IN ('observation', 'discharged', 'admitted', 'referred'));
  END IF;
END $$;

COMMENT ON COLUMN public.clinic_visits.status IS
  'Visit disposition: observation | discharged | admitted | referred';

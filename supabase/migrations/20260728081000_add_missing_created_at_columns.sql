-- Restore columns that Prisma projects on every unqualified read/write.
-- Their absence turns otherwise-valid alumni, credit-note, and JSS operations
-- into PostgreSQL 42703 / Prisma P2022 failures.

BEGIN;

-- Adding the stable default lets PostgreSQL populate legacy rows without firing
-- the existing updated_at triggers and falsifying their modification history.
ALTER TABLE public.alumni_event_registrations
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ(6)
  DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE public.credit_note_applications
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ(6)
  DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE public.jss_practical_scores
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ(6)
  DEFAULT CURRENT_TIMESTAMP;

-- Repair a partially-created column that exists but lacks Prisma's default.
ALTER TABLE public.alumni_event_registrations
  ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE public.credit_note_applications
  ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE public.jss_practical_scores
  ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
  IF (
    SELECT count(*)
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN (
        'alumni_event_registrations',
        'credit_note_applications',
        'jss_practical_scores'
      )
      AND column_name = 'created_at'
      AND data_type = 'timestamp with time zone'
      AND datetime_precision = 6
      AND is_nullable = 'YES'
      AND column_default IS NOT NULL
  ) <> 3 THEN
    RAISE EXCEPTION
      'created_at repair failed for alumni registrations, credit applications, or JSS scores';
  END IF;
END
$$;

COMMIT;

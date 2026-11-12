-- BPB-TERTIARY-ADMISSION-PROGRESSION (feature 84, FR-013..FR-015): the ceremony reservation
-- counter, the reason on a registration event and the alumni-invitation recipient kind.
-- Additive to 20261110174710_tertiary_admission_progression.sql, which is left untouched.
BEGIN;

-- Capacity is taken by an atomic in-transaction increment of this counter, so concurrent
-- registrations can never exceed the published capacity (the CHECK is the DB-side guarantee).
ALTER TABLE public.tertiary_ceremonies
  ADD COLUMN IF NOT EXISTS reserved_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.tertiary_ceremonies
  DROP CONSTRAINT IF EXISTS tertiary_ceremonies_reserved_count_check;
ALTER TABLE public.tertiary_ceremonies
  ADD CONSTRAINT tertiary_ceremonies_reserved_count_check
  CHECK (reserved_count >= 0 AND reserved_count <= capacity);

ALTER TABLE public.tertiary_ceremony_registration_events
  ADD COLUMN IF NOT EXISTS reason text;
ALTER TABLE public.tertiary_ceremony_registration_events
  DROP CONSTRAINT IF EXISTS tertiary_ceremony_registration_events_reason_check;
ALTER TABLE public.tertiary_ceremony_registration_events
  ADD CONSTRAINT tertiary_ceremony_registration_events_reason_check
  CHECK (reason IS NULL OR char_length(reason) <= 200);

-- The recipient kind is part of the authorised (purpose, recipient, channel) triple.
ALTER TABLE public.tertiary_alumni_invitations
  ADD COLUMN IF NOT EXISTS recipient_kind text NOT NULL DEFAULT 'unspecified';
ALTER TABLE public.tertiary_alumni_invitations
  ALTER COLUMN recipient_kind DROP DEFAULT;
ALTER TABLE public.tertiary_alumni_invitations
  DROP CONSTRAINT IF EXISTS tertiary_alumni_invitations_recipient_kind_check;
ALTER TABLE public.tertiary_alumni_invitations
  ADD CONSTRAINT tertiary_alumni_invitations_recipient_kind_check
  CHECK (btrim(recipient_kind) <> '' AND char_length(recipient_kind) <= 32);

COMMIT;

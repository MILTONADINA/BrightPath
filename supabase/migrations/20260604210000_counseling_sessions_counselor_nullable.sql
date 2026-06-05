-- Counseling sessions can be scheduled before a counselor is assigned, so
-- counselor_id must be nullable. The frontend already models it as
-- `counselor_id: string | null` and the "Schedule Session" form posts null.
-- Safe + additive: relaxing NOT NULL never invalidates existing rows.

ALTER TABLE public.counseling_sessions
  ALTER COLUMN counselor_id DROP NOT NULL;

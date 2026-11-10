-- BP-ATTENDANCE-SESSION-001 (FR-017, US-31.2).
-- An open request carries a client intent. The intent is stored on the configured
-- session aggregate so a replayed open (lost response, retry under a new request id)
-- returns the same aggregate instead of creating a second one. Intents are unique per
-- tenant; a session already opened without an intent (NULL) is unaffected.
BEGIN;

ALTER TABLE public.attendance_sessions
  ADD COLUMN IF NOT EXISTS open_intent_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_sessions_open_intent
  ON public.attendance_sessions (tenant_id, open_intent_id)
  WHERE open_intent_id IS NOT NULL;

COMMIT;

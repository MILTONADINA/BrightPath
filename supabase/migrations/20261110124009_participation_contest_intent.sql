-- BP-BLUEPRINT-0669-001 (feature 63, FR-003): an idempotent contest. Every
-- contest mutation carries an intent id; a retry with the same intent returns
-- the same contest (AGENTS.md: durable idempotency). The table is new in this
-- feature, so the column is added NOT NULL only when no rows exist; the
-- migration stops rather than invent an intent for an existing row.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.participation_contests) THEN
    RAISE EXCEPTION 'participation_contests has rows; backfill intent_id before this migration'
      USING ERRCODE = 'check_violation';
  END IF;
END
$$;

ALTER TABLE public.participation_contests
  ADD COLUMN IF NOT EXISTS intent_id uuid NOT NULL;

ALTER TABLE public.participation_contests
  ADD CONSTRAINT participation_contests_intent_key UNIQUE (tenant_id, intent_id);

COMMIT;

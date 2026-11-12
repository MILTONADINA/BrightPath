-- BP-BLUEPRINT-0670-001 (feature 63, US-63.2 / FR-005): generated support cues
-- are created through an idempotent POST, so a retry with the same intent must
-- return the cue it already created instead of inserting a duplicate.
--   * intent_id is nullable: legacy cues backfilled by 20261110093120 have none;
--   * source_value_id links a generated cue to the indicator value it came from,
--     so an intent replay can be checked against the same value;
--   * the unique key is partial, so only generated cues compete for an intent;
--   * tenant_id is part of the key, so an intent cannot collide across tenants.
BEGIN;

ALTER TABLE public.support_cues
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS source_value_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS support_cues_intent_key
  ON public.support_cues (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;

COMMIT;

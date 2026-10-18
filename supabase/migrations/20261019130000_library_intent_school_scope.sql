-- BPA-LIBRARY (feature 23): an intent id belongs to one school, not one tenant.
--
-- library_intents was keyed (tenant_id, intent_id), and so were the effect
-- tables' intent uniques. A caller in school B who reused an intent id already
-- spent in school A of the same tenant was refused (LIBRARY.INTENT.REUSED or a
-- raw unique violation), which confirms that the id exists elsewhere in the
-- tenant. Every intent key now includes organization_id, so a school only ever
-- sees collisions with its own intents. The ledger key and the effect-table
-- backstops are widened together: widening only the ledger would let the
-- second school pass the ledger and then fail on the tenant-wide backstop.
--
-- Additive and re-runnable. A wider key cannot be violated by rows that
-- satisfied the narrower one, so no stored row can fail it.
--
-- Rollback (only valid while no two schools of a tenant share an intent id):
--   ALTER TABLE public.library_intents DROP CONSTRAINT library_intents_pkey;
--   ALTER TABLE public.library_intents
--     ADD CONSTRAINT library_intents_pkey PRIMARY KEY (tenant_id, intent_id);
--   and likewise restore (tenant_id, intent_id) / (tenant_id, filed_intent_id)
--   on the constraints and indexes recreated below.

BEGIN;

ALTER TABLE public.library_intents DROP CONSTRAINT IF EXISTS library_intents_pkey;
ALTER TABLE public.library_intents
  ADD CONSTRAINT library_intents_pkey
  PRIMARY KEY (tenant_id, organization_id, intent_id);

ALTER TABLE public.library_custody_transitions
  DROP CONSTRAINT IF EXISTS library_custody_transitions_intent_key;
ALTER TABLE public.library_custody_transitions
  ADD CONSTRAINT library_custody_transitions_intent_key
  UNIQUE (tenant_id, organization_id, intent_id);

ALTER TABLE public.library_loans DROP CONSTRAINT IF EXISTS library_loans_intent_key;
ALTER TABLE public.library_loans
  ADD CONSTRAINT library_loans_intent_key
  UNIQUE (tenant_id, organization_id, intent_id);

ALTER TABLE public.library_loss_versions
  DROP CONSTRAINT IF EXISTS library_loss_versions_intent_key;
ALTER TABLE public.library_loss_versions
  ADD CONSTRAINT library_loss_versions_intent_key
  UNIQUE (tenant_id, organization_id, intent_id);

ALTER TABLE public.library_fine_obligations
  DROP CONSTRAINT IF EXISTS library_fine_obligations_intent_key;
ALTER TABLE public.library_fine_obligations
  ADD CONSTRAINT library_fine_obligations_intent_key
  UNIQUE (tenant_id, organization_id, intent_id);

ALTER TABLE public.library_fine_appeals
  DROP CONSTRAINT IF EXISTS library_fine_appeals_filed_intent_key;
ALTER TABLE public.library_fine_appeals
  ADD CONSTRAINT library_fine_appeals_filed_intent_key
  UNIQUE (tenant_id, organization_id, filed_intent_id);

DROP INDEX IF EXISTS public.library_reservations_tenant_intent_key;
CREATE UNIQUE INDEX library_reservations_tenant_intent_key
  ON public.library_reservations (tenant_id, organization_id, intent_id)
  WHERE intent_id IS NOT NULL;

DROP INDEX IF EXISTS public.library_loans_return_intent_key;
CREATE UNIQUE INDEX library_loans_return_intent_key
  ON public.library_loans (tenant_id, organization_id, return_intent_id)
  WHERE return_intent_id IS NOT NULL;

DROP INDEX IF EXISTS public.library_fine_appeals_decision_intent_key;
CREATE UNIQUE INDEX library_fine_appeals_decision_intent_key
  ON public.library_fine_appeals (tenant_id, organization_id, decision_intent_id)
  WHERE decision_intent_id IS NOT NULL;

COMMIT;

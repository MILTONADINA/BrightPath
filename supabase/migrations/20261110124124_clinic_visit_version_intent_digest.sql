-- US-07.2 / FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014): every encounter
-- correction version stores its client intent id and the effect digest that binds
-- the operation, actor, school, intent, encounter, base version and content. A
-- replayed intent matches only that same correction; a reused intent conflicts.
-- Versions written before this column existed carry no intent and are not replayable.
BEGIN;

ALTER TABLE public.clinic_visit_versions
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS effect_digest char(64)
    CHECK (effect_digest IS NULL OR effect_digest ~ '^[0-9a-f]{64}$');

ALTER TABLE public.clinic_visit_versions
  DROP CONSTRAINT IF EXISTS clinic_visit_versions_intent_digest_pair;
ALTER TABLE public.clinic_visit_versions
  ADD CONSTRAINT clinic_visit_versions_intent_digest_pair
    CHECK ((intent_id IS NULL) = (effect_digest IS NULL));

ALTER TABLE public.clinic_visit_versions
  DROP CONSTRAINT IF EXISTS clinic_visit_versions_tenant_intent_key;
ALTER TABLE public.clinic_visit_versions
  ADD CONSTRAINT clinic_visit_versions_tenant_intent_key
    UNIQUE (tenant_id, intent_id);

COMMIT;

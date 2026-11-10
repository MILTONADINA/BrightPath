-- FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014): each clinical effect row stores
-- the digest that binds its operation, actor, school, intent and content. A replayed
-- intent matches only that same effect. Both tables are introduced on this unreleased
-- branch and hold no production rows.
BEGIN;

ALTER TABLE public.clinical_referrals
  ADD COLUMN IF NOT EXISTS effect_digest char(64) NOT NULL
    CHECK (effect_digest ~ '^[0-9a-f]{64}$');

ALTER TABLE public.clinical_service_obligations
  ADD COLUMN IF NOT EXISTS effect_digest char(64) NOT NULL
    CHECK (effect_digest ~ '^[0-9a-f]{64}$');

COMMIT;

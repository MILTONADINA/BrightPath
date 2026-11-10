-- FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014): the emergency-action and
-- screening-observation write paths bind their intent to the operation, actor,
-- school, intent and effect content by a digest, as the referral and obligation
-- paths already do. Both tables are introduced on this unreleased branch and hold
-- no production rows.
BEGIN;

ALTER TABLE public.clinical_emergency_actions
  ADD COLUMN IF NOT EXISTS effect_digest char(64) NOT NULL
    CHECK (effect_digest ~ '^[0-9a-f]{64}$');

ALTER TABLE public.clinical_screening_observations
  ADD COLUMN IF NOT EXISTS effect_digest char(64) NOT NULL
    CHECK (effect_digest ~ '^[0-9a-f]{64}$');

COMMIT;

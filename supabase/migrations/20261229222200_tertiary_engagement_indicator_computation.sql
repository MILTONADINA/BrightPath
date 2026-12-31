-- SL-ENGAGE (features/feature-85): one computed indicator per model and course.
-- Additive only: no existing row is rewritten, backfilled or imported. Row
-- security and the direct-access denial of 20261110124406 stay in force.
-- Forward recovery: additive columns and a unique key; an indicator is derived
-- from recorded attendance and is recomputed, never hand-repaired.
BEGIN;
ALTER TABLE public.engagement_indicators
  ADD COLUMN computed_by uuid,
  ADD COLUMN intent_id uuid;
-- NOT VALID: enforced for every new row; an earlier row is left as it is.
ALTER TABLE public.engagement_indicators
  ADD CONSTRAINT engagement_indicators_computed CHECK (
    computed_by IS NOT NULL AND intent_id IS NOT NULL) NOT VALID;
-- LB-08-SUPPRESSION: no stored figure for fewer than five learners.
ALTER TABLE public.engagement_indicators
  ADD CONSTRAINT engagement_indicators_cohort_floor CHECK (cohort_size >= 5) NOT VALID;
ALTER TABLE public.engagement_indicators
  ADD CONSTRAINT engagement_indicators_cohort_key_unique
  UNIQUE (tenant_id, organization_id, model_rule_id, cohort_key);
COMMIT;

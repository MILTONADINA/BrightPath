-- FR-002 / LB-07: a legacy clinic visit records the school consent/assent policy
-- version it was recorded under. Nullable: rows written before this migration
-- carry no policy id. New writes are refused without a published policy (service
-- layer), so every row written from now on carries one.
BEGIN;

ALTER TABLE public.clinic_visits
  ADD COLUMN IF NOT EXISTS consent_policy_version_id uuid
    REFERENCES public.clinical_consent_policy_versions(id);

COMMIT;

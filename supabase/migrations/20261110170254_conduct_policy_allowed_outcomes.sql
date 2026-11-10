-- FR-007 / FR-015 / US-60.7 (feature 60, conduct and due process).
-- The outcome types a school's conduct policy permits are a school-policy value
-- the spec states no default for (LB-07): the column is nullable with no
-- default, and a sanction is refused (POLICY_MISSING) until a policy version in
-- force names the allowed outcome types. Existing rows stay NULL.
BEGIN;

ALTER TABLE public.conduct_policy_versions
  ADD COLUMN IF NOT EXISTS allowed_outcome_types text[]
  CHECK (
    allowed_outcome_types IS NULL
    OR (cardinality(allowed_outcome_types) BETWEEN 1 AND 20)
  );

COMMIT;

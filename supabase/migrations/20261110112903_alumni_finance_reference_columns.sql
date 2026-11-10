-- BPB-ALUMNI-CONTRIBUTION-MODEL FR-006 / US-44.3: a finance-linked contribution
-- may also cite a restricted-purpose allocation, a recurring mandate and a
-- correction/refund. Each reference is an opaque finance ledger id that the
-- backend resolves through the finance port before the claim is proved; the
-- columns are nullable, so existing rows keep their current meaning. Finance
-- tables are owned by other features, so these columns carry no foreign key.
-- The tenant scope is still enforced by the backend predicate on every read
-- and write (service_role bypasses RLS).

ALTER TABLE public.alumni_contribution_families
  ADD COLUMN IF NOT EXISTS restricted_allocation_id uuid,
  ADD COLUMN IF NOT EXISTS mandate_id uuid,
  ADD COLUMN IF NOT EXISTS correction_id uuid;

COMMENT ON COLUMN public.alumni_contribution_families.restricted_allocation_id IS
  'Finance restricted-purpose allocation the claim cites; must resolve to the same currency as the settlement (FR-006).';
COMMENT ON COLUMN public.alumni_contribution_families.mandate_id IS
  'Finance recurring mandate the claim cites; must resolve to the same currency (FR-006).';
COMMENT ON COLUMN public.alumni_contribution_families.correction_id IS
  'Finance correction or refund the claim cites; must resolve to the same currency (FR-006).';

-- BPB-ALUMNI-CONTRIBUTION-MODEL (features/feature-44-alumni-contribution-model.md)
-- FR-005 / US-44.3: one finance settlement backs at most one contribution family.
--
-- The finance-link operation derives a monetary contribution from an exact
-- finance settlement. Without this index two alumni records could both cite the
-- same settlement and double the donation total. The partial unique index is the
-- database backstop under the service-level check (a bypassed service still fails).

CREATE UNIQUE INDEX IF NOT EXISTS alumni_contribution_families_one_finance_settlement
  ON public.alumni_contribution_families (tenant_id, finance_settlement_id)
  WHERE finance_settlement_id IS NOT NULL;

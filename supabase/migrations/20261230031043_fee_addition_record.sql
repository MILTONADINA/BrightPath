-- BP-FEE-POLICY-DRAFT-001 (features/feature-19 FR-019.j): a fee that is charged
-- in addition to a billed fee, recorded by a drafter and approved by a second
-- person. Additive only. Reversal: revert the code, then drop this table.
BEGIN;

CREATE TABLE IF NOT EXISTS public.finance_fee_additions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  new_fee_kind     varchar(9) NOT NULL CHECK (new_fee_kind IN ('structure', 'item')),
  new_fee_key      uuid NOT NULL,
  old_fee_kind     varchar(9) NOT NULL CHECK (old_fee_kind IN ('structure', 'item')),
  old_fee_key      uuid NOT NULL,
  reason           varchar(500) NOT NULL,
  drafted_by       uuid NOT NULL,
  drafted_at       timestamptz NOT NULL DEFAULT now(),
  approved_by      uuid,
  approved_at      timestamptz,
  withdrawn_by     uuid,
  withdrawn_at     timestamptz,
  CONSTRAINT finance_fee_additions_two_fees CHECK (new_fee_key <> old_fee_key),
  CONSTRAINT finance_fee_additions_second_person CHECK (approved_by IS NULL OR approved_by <> drafted_by),
  CONSTRAINT finance_fee_additions_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_fee_additions_live_pair
  ON public.finance_fee_additions (tenant_id, organization_id, academic_year_id, new_fee_key, old_fee_key)
  WHERE withdrawn_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_finance_fee_additions_scope
  ON public.finance_fee_additions (tenant_id, organization_id, academic_year_id, id);

ALTER TABLE public.finance_fee_additions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS finance_fee_additions_deny_direct ON public.finance_fee_additions;
CREATE POLICY finance_fee_additions_deny_direct ON public.finance_fee_additions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.finance_fee_additions FROM anon, authenticated;

COMMIT;

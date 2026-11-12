-- BP-LIBRARY-FINE-ASSESS-001 (FR-009, FR-015, US-23.8). A policy-assessed fine
-- is an exact-money obligation: integer minor units in one explicit currency,
-- bound to the approved policy version and the loan or loss source it was
-- assessed against. The obligation fact is written in the same transaction as
-- the fine and is append-only; the fine row keeps its mutable workflow status
-- (pending, disputed, waived, reversed).
--
-- Minor units follow the platform's finance convention (two decimal places, as
-- finance/exact-decimal.helper.ts). The finance ledger reference is NOT a column
-- here: the finance obligation workflow (features 18 and 19) is not built yet,
-- and a ledger reference invented by this feature would be false.
--
-- Backfill: every existing policy-assessed fine gets exactly one obligation with
-- its own currency; a fine with no currency cannot be bound and is left without
-- one (nothing is guessed).
BEGIN;

CREATE TABLE IF NOT EXISTS public.library_fine_obligations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  fine_id UUID NOT NULL REFERENCES public.library_fines(id) ON DELETE CASCADE,
  source_kind VARCHAR(10) NOT NULL CHECK (source_kind IN ('loan', 'loss')),
  source_id UUID NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  policy_version_id UUID NOT NULL REFERENCES public.library_fine_policy_versions(id) ON DELETE NO ACTION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_fine_obligations_fine_key UNIQUE (fine_id)
);

CREATE INDEX IF NOT EXISTS idx_library_fine_obligations_source
  ON public.library_fine_obligations (tenant_id, source_kind, source_id);

DROP TRIGGER IF EXISTS library_fine_obligations_no_update_delete ON public.library_fine_obligations;
CREATE TRIGGER library_fine_obligations_no_update_delete
  BEFORE UPDATE OR DELETE ON public.library_fine_obligations
  FOR EACH ROW EXECUTE FUNCTION public.library_custody_facts_append_only();

ALTER TABLE public.library_fine_obligations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_fine_obligations FROM anon, authenticated;

DROP POLICY IF EXISTS library_fine_obligations_deny_direct ON public.library_fine_obligations;
CREATE POLICY library_fine_obligations_deny_direct ON public.library_fine_obligations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

INSERT INTO public.library_fine_obligations
  (tenant_id, organization_id, fine_id, source_kind, source_id, amount_minor, currency, policy_version_id)
SELECT f.tenant_id, p.organization_id, f.id, f.source_kind, f.source_id,
       (f.amount * 100)::BIGINT, f.currency, f.policy_version_id
FROM public.library_fines f
JOIN public.library_fine_policy_versions p ON p.id = f.policy_version_id
WHERE f.policy_version_id IS NOT NULL
  AND f.source_kind IN ('loan', 'loss')
  AND f.source_id IS NOT NULL
  AND f.currency IS NOT NULL
  AND f.amount > 0
ON CONFLICT (fine_id) DO NOTHING;

COMMIT;

-- BP-LIBRARY-FINE-APPEAL-001 (US-23.8, FR-014). A reversed appeal appends a
-- compensating exact-money fact; it never edits or deletes the original
-- obligation. One correction per appeal, in integer minor units and the
-- obligation's own currency, negative so that obligation + corrections nets to
-- the amount still owed. Append-only like the obligation it corrects.
BEGIN;

CREATE TABLE IF NOT EXISTS public.library_fine_obligation_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  fine_id UUID NOT NULL REFERENCES public.library_fines(id) ON DELETE CASCADE,
  obligation_id UUID NOT NULL REFERENCES public.library_fine_obligations(id) ON DELETE CASCADE,
  appeal_id UUID NOT NULL REFERENCES public.library_fine_appeals(id) ON DELETE CASCADE,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('reversal')),
  amount_minor BIGINT NOT NULL CHECK (amount_minor < 0),
  currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  reason VARCHAR(500) NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_fine_obligation_corrections_appeal_key UNIQUE (appeal_id)
);

CREATE INDEX IF NOT EXISTS idx_library_fine_obligation_corrections_obligation
  ON public.library_fine_obligation_corrections (tenant_id, obligation_id);

DROP TRIGGER IF EXISTS library_fine_obligation_corrections_no_update_delete
  ON public.library_fine_obligation_corrections;
CREATE TRIGGER library_fine_obligation_corrections_no_update_delete
  BEFORE UPDATE OR DELETE ON public.library_fine_obligation_corrections
  FOR EACH ROW EXECUTE FUNCTION public.library_custody_facts_append_only();

ALTER TABLE public.library_fine_obligation_corrections ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_fine_obligation_corrections FROM anon, authenticated;

DROP POLICY IF EXISTS library_fine_obligation_corrections_deny_direct
  ON public.library_fine_obligation_corrections;
CREATE POLICY library_fine_obligation_corrections_deny_direct
  ON public.library_fine_obligation_corrections
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

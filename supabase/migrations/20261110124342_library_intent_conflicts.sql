-- BP-LIBRARY-CUSTODY-001 (FR-013). The loser of a custody race is stored, not
-- discarded: the winning intent changes custody exactly once (compare-and-set on
-- the copy or licence version) and every losing intent is kept as CONFLICTED
-- with its reason. A conflict is evidence for reconciliation only; no row here
-- creates a fine, a loss or an educational-record block.
--
-- A retry of a conflicted intent is answered from this row (same reason) and is
-- never re-run, so a later free copy cannot silently turn it into a success.
--
-- Expand-only: one new table, no existing table is changed.
BEGIN;

CREATE TABLE IF NOT EXISTS public.library_intent_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  operation VARCHAR(60) NOT NULL,
  intent_id UUID NOT NULL,
  digest VARCHAR(64) NOT NULL,
  resource_id UUID NOT NULL,
  reason VARCHAR(40) NOT NULL CHECK (
    reason IN (
      'copy_unavailable',
      'custody_version_changed',
      'copy_on_loan',
      'copy_reserved',
      'licence_capacity'
    )
  ),
  status VARCHAR(12) NOT NULL DEFAULT 'CONFLICTED' CHECK (status = 'CONFLICTED'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_intent_conflicts_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.library_intent_conflicts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_intent_conflicts FROM anon, authenticated;

DROP POLICY IF EXISTS library_intent_conflicts_deny_direct ON public.library_intent_conflicts;
CREATE POLICY library_intent_conflicts_deny_direct ON public.library_intent_conflicts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

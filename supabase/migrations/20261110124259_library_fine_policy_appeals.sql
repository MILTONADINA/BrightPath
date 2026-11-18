-- BP-LIBRARY-FINE-ASSESS-001 / BP-LIBRARY-FINE-APPEAL-001 (US-23.8, FR-014, FR-015).
--
-- A library fine is assessed only under a published, versioned fine policy of
-- its school. The policy carries the currency, the per-source headroom cap, the
-- appeal window and the late-appeal rule; there is no code default. A fine
-- assessed under a policy records its source (loan or loss), the assessor and
-- the assessment day, so an appeal can be timed and reviewed by someone else.
-- An appeal is one reasoned, append-once review of one fine.
--
-- Expand-only: new tables, and nullable columns on library_fines. Legacy fines
-- keep NULL policy binding and therefore cannot be appealed (no default window).
BEGIN;

CREATE TABLE IF NOT EXISTS public.library_fine_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version >= 1),
  currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  max_amount_per_source NUMERIC(10, 2) NOT NULL CHECK (max_amount_per_source > 0),
  appeal_window_days INTEGER NOT NULL CHECK (appeal_window_days BETWEEN 1 AND 365),
  late_appeal_rule VARCHAR(20) NOT NULL CHECK (late_appeal_rule IN ('refuse', 'review')),
  published_by UUID NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_fine_policy_versions_key UNIQUE (tenant_id, organization_id, version)
);

ALTER TABLE public.library_fines
  ADD COLUMN IF NOT EXISTS policy_version_id UUID NULL
    REFERENCES public.library_fine_policy_versions(id),
  ADD COLUMN IF NOT EXISTS assessed_by UUID NULL,
  ADD COLUMN IF NOT EXISTS assessed_on DATE NULL,
  ADD COLUMN IF NOT EXISTS source_kind VARCHAR(10) NULL,
  ADD COLUMN IF NOT EXISTS source_id UUID NULL,
  ADD COLUMN IF NOT EXISTS currency CHAR(3) NULL;

ALTER TABLE public.library_fines
  DROP CONSTRAINT IF EXISTS library_fines_assessed_shape_check;

ALTER TABLE public.library_fines
  ADD CONSTRAINT library_fines_assessed_shape_check CHECK (
    policy_version_id IS NULL
    OR (
      assessed_by IS NOT NULL
      AND assessed_on IS NOT NULL
      AND source_kind IN ('loan', 'loss')
      AND source_id IS NOT NULL
      AND currency IS NOT NULL
    )
  );

CREATE TABLE IF NOT EXISTS public.library_fine_appeals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  fine_id UUID NOT NULL REFERENCES public.library_fines(id) ON DELETE CASCADE,
  filed_by UUID NOT NULL,
  filed_on DATE NOT NULL,
  timely BOOLEAN NOT NULL,
  reason VARCHAR(500) NOT NULL,
  disputed_amount NUMERIC(10, 2) NOT NULL CHECK (disputed_amount > 0),
  status VARCHAR(10) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'upheld', 'reversed')),
  decided_by UUID NULL,
  decided_on DATE NULL,
  decision_reason VARCHAR(500) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_fine_appeals_fine_key UNIQUE (fine_id),
  CONSTRAINT library_fine_appeals_shape_check CHECK (
    (status = 'open' AND decided_by IS NULL AND decided_on IS NULL AND decision_reason IS NULL)
    OR (
      status IN ('upheld', 'reversed')
      AND decided_by IS NOT NULL
      AND decided_by <> filed_by
      AND decided_on IS NOT NULL
      AND decision_reason IS NOT NULL
    )
  )
);

ALTER TABLE public.library_fine_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_fine_appeals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_fine_policy_versions FROM anon, authenticated;
REVOKE ALL ON public.library_fine_appeals FROM anon, authenticated;

DROP POLICY IF EXISTS library_fine_policy_versions_deny_direct ON public.library_fine_policy_versions;
CREATE POLICY library_fine_policy_versions_deny_direct ON public.library_fine_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS library_fine_appeals_deny_direct ON public.library_fine_appeals;
CREATE POLICY library_fine_appeals_deny_direct ON public.library_fine_appeals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

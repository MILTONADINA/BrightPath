-- BP-LIBRARY-COPY-REGISTER-001 (US-23.2 / FR-012): one individually identified
-- physical copy, scoped to one tenant and one leaf school, with append-only
-- custody history. A copy_identifier is unique within (tenant, school), so a
-- duplicate identifier cannot create a second copy of the same physical item.
--
-- Expand-only: two new tenant-scoped tables with RLS on and direct access denied
-- to non-bypass roles, plus one nullable copy link on loans. No existing loan,
-- counter or reservation row is rewritten.
BEGIN;

CREATE TABLE public.library_copies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title_id UUID NOT NULL REFERENCES public.library_titles(id) ON DELETE NO ACTION,
  copy_identifier VARCHAR(100) NOT NULL,
  condition VARCHAR(20) NOT NULL DEFAULT 'good',
  status VARCHAR(20) NOT NULL DEFAULT 'available',
  custody_version INTEGER NOT NULL DEFAULT 1,
  retired_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_copies_identifier_key UNIQUE (tenant_id, organization_id, copy_identifier),
  CONSTRAINT library_copies_status_check CHECK (status IN ('available', 'retired')),
  CONSTRAINT library_copies_condition_check CHECK (condition IN ('good', 'fair', 'poor', 'damaged'))
);

CREATE TABLE public.library_copy_custody (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  copy_id UUID NOT NULL REFERENCES public.library_copies(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  event VARCHAR(20) NOT NULL,
  condition VARCHAR(20) NOT NULL,
  recorded_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_copy_custody_version_key UNIQUE (copy_id, version),
  CONSTRAINT library_copy_custody_event_check CHECK (event IN ('registered', 'retired'))
);

CREATE INDEX idx_library_copies_title ON public.library_copies (title_id);

ALTER TABLE public.library_copies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_copy_custody ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_copies FROM anon, authenticated;
REVOKE ALL ON public.library_copy_custody FROM anon, authenticated;

DROP POLICY IF EXISTS library_copies_deny_direct ON public.library_copies;
CREATE POLICY library_copies_deny_direct ON public.library_copies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS library_copy_custody_deny_direct ON public.library_copy_custody;
CREATE POLICY library_copy_custody_deny_direct ON public.library_copy_custody
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- A loan may bind the copy it lends. Nullable: prototype loans predate copies
-- and are not backfilled. A retirement refuses while a bound loan is open.
ALTER TABLE public.library_borrowings
  ADD COLUMN copy_id UUID REFERENCES public.library_copies(id) ON DELETE NO ACTION;

CREATE INDEX idx_library_borrowings_copy_open ON public.library_borrowings (copy_id)
  WHERE returned_date IS NULL;

COMMIT;

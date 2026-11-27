-- BP-LIBRARY-LICENCE-REGISTER-001 (US-23.3 / FR-016): a digital resource licence
-- records its exact entitlement reference, a concurrency limit above zero and an
-- expiry instant. Digital access is a seat on an active licence. A title or a
-- physical copy never grants digital use rights, because no seat can reference them.
--
-- Expand-only: two new tenant-scoped tables with RLS on and direct access denied
-- to non-bypass roles. No existing resource, loan or counter row is rewritten.
BEGIN;

CREATE TABLE public.library_licences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  entitlement_ref VARCHAR(200) NOT NULL,
  concurrency_limit INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_licences_concurrency_check CHECK (concurrency_limit > 0),
  CONSTRAINT library_licences_entitlement_key UNIQUE (tenant_id, organization_id, entitlement_ref)
);

CREATE TABLE public.library_licence_seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  licence_id UUID NOT NULL REFERENCES public.library_licences(id) ON DELETE CASCADE,
  holder_id UUID NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_at TIMESTAMPTZ
);

CREATE INDEX idx_library_licence_seats_open ON public.library_licence_seats (licence_id)
  WHERE released_at IS NULL;

ALTER TABLE public.library_licences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_licence_seats ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_licences FROM anon, authenticated;
REVOKE ALL ON public.library_licence_seats FROM anon, authenticated;

DROP POLICY IF EXISTS library_licences_deny_direct ON public.library_licences;
CREATE POLICY library_licences_deny_direct ON public.library_licences
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS library_licence_seats_deny_direct ON public.library_licence_seats;
CREATE POLICY library_licence_seats_deny_direct ON public.library_licence_seats
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

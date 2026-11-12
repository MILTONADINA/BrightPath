-- BPB-RESEARCH-SUPERVISION FR-001 / US-77.1 - research family activation.
--
-- Expand-only. Adds research_family_activations: the explicit, versioned profile list
-- that activates a research family (BP-RESEARCH-001, BP-TVET-COMPETENCY-001). Both
-- families are nonterminal candidates: no row is created here, so no family is active
-- by default and the authority status reports every family as inactive until the
-- owner's profile activates it (no spec'd operation writes this table).
--
-- Scope: tenant_id and the ADR-006 leaf organization_id, with the composite same-tenant
-- school foreign key. RLS is enabled and anon/authenticated are revoked; the backend
-- (service_role) predicates tenant and school explicitly.

BEGIN;

CREATE TABLE public.research_family_activations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  family TEXT NOT NULL,
  profile_version TEXT NOT NULL,
  activated_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_family_activations_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_family_activations_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_family_activations_family_check
    CHECK (family IN ('BP-RESEARCH-001', 'BP-TVET-COMPETENCY-001')),
  CONSTRAINT research_family_activations_window_check
    CHECK (revoked_at IS NULL OR revoked_at > activated_at),
  CONSTRAINT research_family_activations_profile_key
    UNIQUE (tenant_id, organization_id, family, profile_version)
);

ALTER TABLE public.research_family_activations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_family_activations FROM anon, authenticated;
CREATE POLICY research_family_activations_deny_direct ON public.research_family_activations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

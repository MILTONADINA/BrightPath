-- feature-36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001, US-36.5).
--
-- A custom-domain ownership claim. A claim is issued with a per-claim challenge
-- token; it is bound only when the exact provider challenge (a DNS TXT record
-- naming this claim and this token) is observed while the claim is still
-- pending and unexpired. Binding grants no tenant, session or school authority.
-- Removal is a separate, audited transition that keeps the row.
--
-- Tenant-scoped: carries tenant_id. Scoped by tenant only (a domain is a tenant
-- property, not a school property), so there is no organization_id.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tenant_domain_claims (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  domain          text NOT NULL CHECK (char_length(domain) BETWEEN 4 AND 253 AND domain = lower(domain)),
  state           text NOT NULL CHECK (state IN ('PENDING', 'BOUND', 'REMOVED')),
  challenge_token text NOT NULL CHECK (char_length(challenge_token) BETWEEN 32 AND 128),
  expires_at      timestamptz NOT NULL,
  intent_id       text NOT NULL CHECK (char_length(intent_id) BETWEEN 16 AND 200),
  actor_id        uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  bound_at        timestamptz,
  removed_at      timestamptz,
  CONSTRAINT tenant_domain_claims_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tenant_domain_claims_bound_at CHECK ((state = 'BOUND') = (bound_at IS NOT NULL))
);

-- One bound owner per domain across all tenants (conflicting ownership is refused
-- by the database, not only by the application check).
CREATE UNIQUE INDEX IF NOT EXISTS tenant_domain_claims_one_bound_owner
  ON public.tenant_domain_claims (domain)
  WHERE state = 'BOUND';

CREATE INDEX IF NOT EXISTS idx_tenant_domain_claims_tenant
  ON public.tenant_domain_claims (tenant_id);

ALTER TABLE public.tenant_domain_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tenant_domain_claims FROM anon, authenticated;

DROP POLICY IF EXISTS tenant_domain_claims_deny_direct ON public.tenant_domain_claims;
CREATE POLICY tenant_domain_claims_deny_direct ON public.tenant_domain_claims
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

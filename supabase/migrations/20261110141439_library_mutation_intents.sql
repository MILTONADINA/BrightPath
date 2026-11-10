-- BP-LIBRARY-INTENT-001 (FR-003 / BP-GLOBAL-AC-004): every library mutation that
-- takes a client intent records it once per tenant. A replay of the same intent
-- with the same request returns the resource that intent created; the same intent
-- with a different request, or on another operation or school, is refused.
--
-- Expand-only: one new tenant-scoped table with RLS on and direct access denied to
-- non-bypass roles. No existing row is rewritten.
BEGIN;

CREATE TABLE public.library_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  operation VARCHAR(60) NOT NULL,
  intent_id UUID NOT NULL,
  digest VARCHAR(64) NOT NULL,
  resource_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_intents_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT library_intents_digest_check CHECK (digest ~ '^[0-9a-f]{64}$')
);

ALTER TABLE public.library_intents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_intents FROM anon, authenticated;

DROP POLICY IF EXISTS library_intents_deny_direct ON public.library_intents;
CREATE POLICY library_intents_deny_direct ON public.library_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

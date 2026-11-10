-- feature-36 FR-003 (BP-REVOCATION-001): durable authority generation.
--
-- authority_generations holds one counter per tenant. Every revocation-class
-- transition (today: the operator restrict and lift in
-- tenant_restriction_transitions) bumps the counter in the same transaction as
-- its own write, so a warm instance that cached an older generation can detect
-- that authority changed. A tenant with no row reads as generation 0. The
-- counter is never decremented and rows are never deleted; the tenant FK
-- cascades only on tenant removal, which is a separate deletion path.
BEGIN;

CREATE TABLE IF NOT EXISTS public.authority_generations (
  tenant_id   uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  generation  bigint NOT NULL DEFAULT 0 CHECK (generation >= 0),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.authority_generations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.authority_generations FROM anon, authenticated;

DROP POLICY IF EXISTS authority_generations_deny_direct ON public.authority_generations;
CREATE POLICY authority_generations_deny_direct ON public.authority_generations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

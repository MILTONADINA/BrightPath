-- features/feature-09 FR-026 (BP-GLOBAL-AC-013, API_DESIGN_SPEC idempotency contract).
-- Durable intent replay for three feature-09 mutations whose own rows carry no intent:
--   communication.user_block.lift, communication.recipient_link.change and
--   communication.locale_template.create.
-- The first request for a (tenant_id, intent_id) inserts its claim in the same
-- transaction as the effect; a repeat with the same operation, actor, scope and request
-- digest replays the first result (result_ref); a different digest, operation, actor or
-- scope is refused with 409. The actor comes from the server-derived session, never
-- from the body. Append-only: a claim is never updated.
-- Restore path: forward-only; a new append-only claim table with no data migration.
--   To roll back, drop the table in a new migration; no existing row is rewritten.
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_mutation_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  intent_id       uuid NOT NULL,
  operation_id    text NOT NULL CHECK (operation_id IN (
                    'communication.user_block.lift',
                    'communication.recipient_link.change',
                    'communication.locale_template.create')),
  actor_id        uuid NOT NULL,
  scope_ref       text NOT NULL CHECK (char_length(scope_ref) BETWEEN 1 AND 200),
  request_digest  text NOT NULL CHECK (char_length(request_digest) = 64),
  result_ref      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_mutation_intents_intent_key UNIQUE (tenant_id, intent_id)
);

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant.
ALTER TABLE public.comm_mutation_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.comm_mutation_intents FROM anon, authenticated;

DROP POLICY IF EXISTS comm_mutation_intents_deny_direct ON public.comm_mutation_intents;
CREATE POLICY comm_mutation_intents_deny_direct ON public.comm_mutation_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

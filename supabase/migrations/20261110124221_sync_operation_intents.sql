-- BP-OFFLINE-SEND-001 (FR-011, BP-OFFLINE-SEND-AC-001).
-- One durable row per authored offline operation intent, keyed by the client
-- intent_id within the tenant. A replay of the same intent returns the stored
-- state instead of a new effect; a different digest or operation for the same
-- intent_id is a conflict. Dependency order is answered from COMMITTED rows.
-- Reads and writes go through NestJS (service_role bypasses RLS).
BEGIN;

CREATE TABLE IF NOT EXISTS public.sync_operation_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  intent_id       uuid NOT NULL,
  operation_id    text NOT NULL CHECK (btrim(operation_id) <> '' AND char_length(operation_id) <= 80),
  record_id       uuid NOT NULL,
  semantic_digest text NOT NULL CHECK (semantic_digest ~ '^[a-f0-9]{64}$'),
  idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
  status          text NOT NULL CHECK (status IN ('PENDING', 'COMMITTED')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sync_operation_intents_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.sync_operation_intents ENABLE ROW LEVEL SECURITY;

-- Direct client access is denied for non-bypass roles.
DROP POLICY IF EXISTS sync_operation_intents_deny_direct ON public.sync_operation_intents;
CREATE POLICY sync_operation_intents_deny_direct ON public.sync_operation_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

-- BP-COMMS-PROVIDER-CHANNEL-001 (features/feature-09 FR-023, FR-015, FR-017).
-- Durable communication outbox. One row per recipient of one accepted message. The
-- row commits with its audit row and its segment reservation before any provider
-- effect. It stores the purpose-specific recipient relationship and the message
-- purpose fixed at enqueue; the dispatch worker rechecks both, and every other
-- mutable gate, before the effect.
--
-- State machine (a compare-and-set on generation moves every transition):
--   queued -> leased -> dispatching -> accepted | failed | indeterminate
--   leased -> suppressed | queued (lease expired before the effect marker)
--   dispatching -> indeterminate (lease expired after the effect marker: never resent)
-- Only queued, leased, dispatching and indeterminate rows hold a segment reservation.
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_outbox (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL,
  channel                   text NOT NULL CHECK (channel IN ('sms')),
  purpose                   text NOT NULL CHECK (char_length(purpose) BETWEEN 1 AND 64),
  recipient_relationship_id uuid NOT NULL REFERENCES public.comm_recipient_relationships(id) ON DELETE RESTRICT,
  body                      text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1600),
  reserved_segments         integer NOT NULL CHECK (reserved_segments >= 1),
  budget_version            integer NOT NULL CHECK (budget_version >= 1),
  state                     text NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'leased', 'dispatching', 'accepted', 'failed', 'indeterminate', 'suppressed')),
  suppression_reason        text,
  generation                integer NOT NULL DEFAULT 0 CHECK (generation >= 0),
  lease_expires_at          timestamptz,
  effect_id                 uuid NOT NULL DEFAULT gen_random_uuid(),
  provider_reference        text,
  batch_intent_id           uuid NOT NULL,
  request_digest            text NOT NULL CHECK (char_length(request_digest) = 64),
  enqueued_by               uuid NOT NULL,
  released_at               timestamptz,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_outbox_batch_recipient_key
    UNIQUE (tenant_id, batch_intent_id, recipient_relationship_id),
  CONSTRAINT comm_outbox_effect_key UNIQUE (effect_id)
);

CREATE INDEX IF NOT EXISTS comm_outbox_claim_idx
  ON public.comm_outbox (created_at)
  WHERE state IN ('queued', 'leased', 'dispatching');

CREATE INDEX IF NOT EXISTS comm_outbox_reservation_idx
  ON public.comm_outbox (tenant_id, created_at)
  WHERE state IN ('queued', 'leased', 'dispatching', 'indeterminate');

CREATE INDEX IF NOT EXISTS comm_outbox_school_idx
  ON public.comm_outbox (tenant_id, organization_id, created_at DESC);

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant and school.
ALTER TABLE public.comm_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_outbox_deny_direct ON public.comm_outbox;
CREATE POLICY comm_outbox_deny_direct ON public.comm_outbox
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

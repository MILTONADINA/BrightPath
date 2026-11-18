-- BP-COMMS-RECIPIENT-LINK-001 / BP-COMMS-RECIPIENT-LINK-AC-001 (features/feature-09 FR-015).
-- A purpose-specific recipient relationship between a learner and a person (for
-- example a guardian or payer). A stored address or a guardian link never subscribes
-- anyone: a relationship is dispatchable only while it is in an active state and
-- its effective interval covers the dispatch instant. Each change is a versioned
-- compare-and-set update; the audit row is written in the same transaction.
-- Overlap per (tenant, learner, person, purpose) is refused by the service inside its
-- transaction; a database exclusion constraint is not used because the btree_gist
-- extension is not established in this repository.
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_recipient_relationships (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  learner_ref     uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  person_ref      uuid NOT NULL REFERENCES public.guardians(id) ON DELETE CASCADE,
  purpose         text NOT NULL CHECK (purpose IN (
                    'guardian_messaging', 'payer_notices', 'pickup_coordination', 'emergency_contact')),
  state           text NOT NULL CHECK (state IN ('established', 'narrowed', 'disputed', 'revoked')),
  effective_from  timestamptz NOT NULL,
  effective_to    timestamptz,
  version         integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL CHECK (char_length(request_digest) = 64),
  actor_id        uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_recipient_relationships_interval_check
    CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT comm_recipient_relationships_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS comm_recipient_relationships_lookup_idx
  ON public.comm_recipient_relationships (tenant_id, learner_ref, person_ref, purpose);

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant and school scope.
ALTER TABLE public.comm_recipient_relationships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_recipient_relationships_deny_direct ON public.comm_recipient_relationships;
CREATE POLICY comm_recipient_relationships_deny_direct ON public.comm_recipient_relationships
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

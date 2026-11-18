-- Feature 81 (BPB-SECURITY-OPERATIONS-INCIDENTS) US-81.5 / US-81.6 /
-- FR-009..FR-013: privacy/security incident register (DC-2: privacy_incidents*,
-- distinct from feature 33's physical-security security_incidents log).
--
-- Class: privacy_incidents is a CONTROL-PLANE record (no tenant_id by design,
-- feature 81 Data Model Requirements): one incident may touch several tenants,
-- so tenant scope lives in privacy_incident_scopes, one row per tenant/leaf.
-- Every table enables RLS and states an explicit deny for client roles; only
-- the NestJS service_role path reads or writes. Release 1 keeps every
-- operation disabled (LB-08-RIGHTS-MANUAL); the tables are expand-only.
-- Reversal: forward-only expand; a later reviewed migration may drop these
-- tables because nothing else references them.
BEGIN;

CREATE TABLE IF NOT EXISTS public.privacy_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id uuid NOT NULL UNIQUE,
  state text NOT NULL DEFAULT 'REPORTED' CHECK (state IN (
    'REPORTED','TRIAGE','CONTAINMENT','EVIDENCE','ASSESSMENT',
    'NOTIFICATION_DECISION','NOTIFIED','RECOVERY','CORRECTION','CLOSED')),
  suspected_or_confirmed text NOT NULL DEFAULT 'SUSPECTED'
    CHECK (suspected_or_confirmed IN ('SUSPECTED','CONFIRMED')),
  account_verified boolean NOT NULL DEFAULT false,
  scope_uncertain boolean NOT NULL DEFAULT true,
  harm text NOT NULL DEFAULT 'UNCERTAIN' CHECK (harm IN ('CONFIRMED','UNCERTAIN','UNLIKELY')),
  clock_origin_at timestamptz,
  -- 'UNDECIDED' or '<policy id>@<policy version>'; never a number of hours.
  deadline_basis text NOT NULL DEFAULT 'UNDECIDED'
    CHECK (deadline_basis = 'UNDECIDED' OR deadline_basis LIKE '%@%'),
  tracked_items jsonb NOT NULL,
  item_exceptions jsonb NOT NULL DEFAULT '{}'::jsonb,
  notification_decision jsonb,
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 2000),
  reported_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.privacy_incident_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.privacy_incidents(id) ON DELETE RESTRICT,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid,
  data_classes text[] NOT NULL DEFAULT '{}',
  subject_count_bucket text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS privacy_incident_scopes_incident_tenant_org_key
  ON public.privacy_incident_scopes (incident_id, tenant_id, organization_id) NULLS NOT DISTINCT;
CREATE INDEX IF NOT EXISTS privacy_incident_scopes_tenant_idx
  ON public.privacy_incident_scopes (tenant_id);

CREATE TABLE IF NOT EXISTS public.privacy_incident_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.privacy_incidents(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('REPORT','TRANSITION','ITEM','DECISION','GRANT','REFUSAL','ACCESS_DENIED')),
  from_state text,
  to_state text,
  outcome text NOT NULL CHECK (outcome IN ('APPLIED','REFUSED')),
  refusal_code text,
  actor_id uuid NOT NULL,
  reason text CHECK (reason IS NULL OR char_length(reason) <= 1000),
  evidence_digest text,
  idempotency_key text,
  request_digest text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS privacy_incident_events_incident_key
  ON public.privacy_incident_events (incident_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS privacy_incident_events_incident_created_idx
  ON public.privacy_incident_events (incident_id, created_at);

CREATE TABLE IF NOT EXISTS public.privacy_incident_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id uuid NOT NULL UNIQUE,
  incident_id uuid NOT NULL REFERENCES public.privacy_incidents(id) ON DELETE RESTRICT,
  grantee_id uuid NOT NULL,
  granted_by uuid NOT NULL,
  purposes text[] NOT NULL CHECK (cardinality(purposes) >= 1
    AND purposes <@ ARRAY['VIEW_INCIDENT','HANDLE_INCIDENT','READ_SCHOOL_CONTENT']::text[]),
  content_tenant_id uuid REFERENCES public.tenants(id) ON DELETE RESTRICT,
  content_organization_id uuid,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (grantee_id <> granted_by),
  CHECK (expires_at > created_at),
  CHECK ((content_tenant_id IS NULL) = (content_organization_id IS NULL))
);
CREATE INDEX IF NOT EXISTS privacy_incident_access_grants_grantee_idx
  ON public.privacy_incident_access_grants (grantee_id, incident_id);

-- Append-only: events are never updated or deleted.
CREATE OR REPLACE FUNCTION public.privacy_incident_events_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'privacy_incident_events is append-only';
END;
$$;
DROP TRIGGER IF EXISTS privacy_incident_events_no_mutation ON public.privacy_incident_events;
CREATE TRIGGER privacy_incident_events_no_mutation
  BEFORE UPDATE OR DELETE ON public.privacy_incident_events
  FOR EACH ROW EXECUTE FUNCTION public.privacy_incident_events_append_only();

ALTER TABLE public.privacy_incidents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.privacy_incidents FROM anon, authenticated;
DROP POLICY IF EXISTS privacy_incidents_deny_direct ON public.privacy_incidents;
CREATE POLICY privacy_incidents_deny_direct ON public.privacy_incidents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.privacy_incident_scopes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.privacy_incident_scopes FROM anon, authenticated;
DROP POLICY IF EXISTS privacy_incident_scopes_deny_direct ON public.privacy_incident_scopes;
CREATE POLICY privacy_incident_scopes_deny_direct ON public.privacy_incident_scopes
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.privacy_incident_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.privacy_incident_events FROM anon, authenticated;
DROP POLICY IF EXISTS privacy_incident_events_deny_direct ON public.privacy_incident_events;
CREATE POLICY privacy_incident_events_deny_direct ON public.privacy_incident_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.privacy_incident_access_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.privacy_incident_access_grants FROM anon, authenticated;
DROP POLICY IF EXISTS privacy_incident_access_grants_deny_direct ON public.privacy_incident_access_grants;
CREATE POLICY privacy_incident_access_grants_deny_direct ON public.privacy_incident_access_grants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

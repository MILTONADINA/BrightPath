-- Feature 33 (BPA-SECURITY-OPERATIONS): visitor entries, assigned guard rounds,
-- restricted incident evidence and facility work orders (FR-001..FR-015).
--
-- Expand-only. Every new table carries tenant_id and the ADR-006 leaf
-- organization_id with same-tenant foreign keys, has RLS enabled and denies
-- direct anon/authenticated access: the NestJS backend (service_role) is the
-- only path, and it predicates tenant AND leaf school on every query.
--
-- security_incidents gains organization_id (nullable: legacy rows have none and
-- are invisible to the restricted read path), retention_class and legal_hold.
-- No retention period is defaulted: periods live in security_retention_policies
-- rows set from the LB-08 legal matrix, and nothing is collected without one.
-- No visitor_logs value is copied; the legacy over-collecting table is left for
-- the separate minimisation (quarantine-first) step.
BEGIN;

-- ------------------------------------------------------------ visitors

CREATE TABLE IF NOT EXISTS public.security_entry_procedures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version > 0),
  required_fields TEXT[] NOT NULL DEFAULT '{}' CHECK (
    required_fields <@ ARRAY['id_document_number', 'phone', 'email']::TEXT[]
  ),
  retention_class VARCHAR(60) NOT NULL CHECK (length(btrim(retention_class)) > 0),
  day_boundary_minutes INTEGER NOT NULL CHECK (day_boundary_minutes BETWEEN 0 AND 1439),
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_entry_procedures_version_key UNIQUE (tenant_id, organization_id, version)
);

CREATE TABLE IF NOT EXISTS public.security_visitor_entries (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  visitor_name VARCHAR(120) NOT NULL,
  purpose VARCHAR(200) NOT NULL,
  host_name VARCHAR(120),
  id_document_number VARCHAR(60),
  phone VARCHAR(30),
  email VARCHAR(254),
  procedure_version INTEGER NOT NULL,
  retention_class VARCHAR(60) NOT NULL,
  staff_performed_procedure BOOLEAN NOT NULL DEFAULT TRUE CHECK (staff_performed_procedure),
  recorded_by UUID NOT NULL,
  entered_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  exited_at TIMESTAMPTZ,
  expired_at TIMESTAMPTZ,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_visitor_entries_closed_once CHECK (exited_at IS NULL OR expired_at IS NULL),
  CONSTRAINT security_visitor_entries_procedure_fk FOREIGN KEY (tenant_id, organization_id, procedure_version)
    REFERENCES public.security_entry_procedures (tenant_id, organization_id, version)
);

CREATE INDEX IF NOT EXISTS idx_security_visitor_entries_scope_created
  ON public.security_visitor_entries (tenant_id, organization_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_security_visitor_entries_expiry
  ON public.security_visitor_entries (tenant_id, organization_id, expires_at);

CREATE TABLE IF NOT EXISTS public.security_visitor_entry_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  entry_id UUID NOT NULL REFERENCES public.security_visitor_entries(id) ON DELETE CASCADE,
  event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('registered', 'exited', 'expired', 'corrected')),
  intent_id UUID,
  actor_id UUID,
  reason VARCHAR(500),
  changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  request_digest VARCHAR(64),
  occurred_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT security_visitor_entry_events_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_security_visitor_entry_events_entry
  ON public.security_visitor_entry_events (tenant_id, organization_id, entry_id);

-- -------------------------------------------------------------- rounds

CREATE TABLE IF NOT EXISTS public.security_round_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  round_id UUID NOT NULL,
  officer_id UUID NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  window_end TIMESTAMPTZ NOT NULL CHECK (window_end > window_start),
  required_checkpoints TEXT[] NOT NULL CHECK (cardinality(required_checkpoints) BETWEEN 1 AND 30),
  completion_rule JSONB NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_round_assignments_round_officer_key UNIQUE (tenant_id, round_id, officer_id)
);

CREATE INDEX IF NOT EXISTS idx_security_round_assignments_officer
  ON public.security_round_assignments (tenant_id, organization_id, officer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.security_round_observations (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  round_id UUID NOT NULL,
  assignment_id UUID NOT NULL REFERENCES public.security_round_assignments(id) ON DELETE CASCADE,
  officer_id UUID NOT NULL,
  checkpoint VARCHAR(120) NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'clear' CHECK (status IN ('clear', 'issue')),
  captured_at TIMESTAMPTZ NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL,
  location_present BOOLEAN NOT NULL,
  late BOOLEAN NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_round_observations_round
  ON public.security_round_observations (tenant_id, organization_id, round_id, officer_id);

-- ----------------------------------------------------------- incidents

ALTER TABLE public.security_incidents
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS retention_class VARCHAR(60),
  ADD COLUMN IF NOT EXISTS legal_hold BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_security_incidents_tenant_org
  ON public.security_incidents (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.security_incident_actors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  incident_id UUID NOT NULL REFERENCES public.security_incidents(id) ON DELETE CASCADE,
  principal_id UUID NOT NULL,
  role VARCHAR(10) NOT NULL CHECK (role IN ('reporter', 'handler', 'reviewer')),
  effective_from TIMESTAMPTZ NOT NULL,
  effective_to TIMESTAMPTZ,
  added_by UUID NOT NULL,
  ended_by UUID,
  intent_id UUID,
  request_digest VARCHAR(64),
  end_intent_id UUID,
  end_request_digest VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_incident_actors_window CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT security_incident_actors_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT security_incident_actors_end_intent_key UNIQUE (tenant_id, end_intent_id)
);

CREATE INDEX IF NOT EXISTS idx_security_incident_actors_incident
  ON public.security_incident_actors (tenant_id, organization_id, incident_id, principal_id);
CREATE UNIQUE INDEX IF NOT EXISTS security_incident_actors_one_open_window
  ON public.security_incident_actors (tenant_id, incident_id, principal_id, role)
  WHERE effective_to IS NULL;

CREATE TABLE IF NOT EXISTS public.security_incident_evidence_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  incident_id UUID NOT NULL REFERENCES public.security_incidents(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version > 0),
  description VARCHAR(4000) NOT NULL,
  persons_involved TEXT[] NOT NULL DEFAULT '{}',
  witnesses TEXT[] NOT NULL DEFAULT '{}',
  typed_references JSONB NOT NULL DEFAULT '[]'::jsonb,
  reason VARCHAR(500) NOT NULL,
  recorded_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_incident_evidence_versions_version_key UNIQUE (tenant_id, incident_id, version),
  CONSTRAINT security_incident_evidence_versions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.security_retention_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  record_kind VARCHAR(30) NOT NULL CHECK (record_kind IN ('incident_evidence', 'visitor_entry', 'round_observation')),
  retention_class VARCHAR(60) NOT NULL,
  period_days INTEGER NOT NULL CHECK (period_days > 0),
  version INTEGER NOT NULL CHECK (version > 0),
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_retention_policies_version_key UNIQUE (tenant_id, organization_id, record_kind, retention_class, version)
);

-- --------------------------------------------------------- work orders

CREATE TABLE IF NOT EXISTS public.facility_work_order_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  type_code VARCHAR(40) NOT NULL CHECK (type_code ~ '^[a-z][a-z0-9_]{0,39}$'),
  version INTEGER NOT NULL CHECK (version > 0),
  required_evidence_kinds TEXT[] NOT NULL CHECK (cardinality(required_evidence_kinds) > 0),
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT facility_work_order_types_version_key UNIQUE (tenant_id, organization_id, type_code, version)
);

CREATE TABLE IF NOT EXISTS public.facility_work_orders (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  type_code VARCHAR(40) NOT NULL,
  type_version INTEGER NOT NULL,
  title VARCHAR(200) NOT NULL,
  location_label VARCHAR(120) NOT NULL,
  linked_security_incident_id UUID,
  linked_maintenance_request_id UUID,
  status VARCHAR(12) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'completed')),
  created_by UUID NOT NULL,
  assignee_id UUID,
  approver_id UUID,
  completed_by UUID,
  completed_at TIMESTAMPTZ,
  completion_evidence JSONB,
  create_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT facility_work_orders_type_fk FOREIGN KEY (tenant_id, organization_id, type_code, type_version)
    REFERENCES public.facility_work_order_types (tenant_id, organization_id, type_code, version),
  CONSTRAINT facility_work_orders_completion_evidence CHECK (
    status <> 'completed' OR (completed_by IS NOT NULL AND completed_at IS NOT NULL AND completion_evidence IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_facility_work_orders_scope_created
  ON public.facility_work_orders (tenant_id, organization_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.facility_work_order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  work_order_id UUID NOT NULL REFERENCES public.facility_work_orders(id) ON DELETE CASCADE,
  event_type VARCHAR(12) NOT NULL CHECK (event_type IN ('created', 'assigned', 'completed')),
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  actor_id UUID NOT NULL,
  changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT facility_work_order_events_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.facility_work_order_safety_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  work_order_id UUID NOT NULL REFERENCES public.facility_work_orders(id) ON DELETE CASCADE,
  decision VARCHAR(12) NOT NULL CHECK (decision IN ('site_safe', 'not_safe')),
  decided_by UUID NOT NULL,
  authority_reference VARCHAR(200) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_facility_work_order_safety_order
  ON public.facility_work_order_safety_decisions (tenant_id, organization_id, work_order_id);

-- ----------------------------------------------------------------- RLS

ALTER TABLE public.security_entry_procedures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_visitor_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_visitor_entry_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_round_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_round_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_incident_actors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_incident_evidence_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_retention_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_work_order_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_work_order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_work_order_safety_decisions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.security_entry_procedures FROM anon, authenticated;
REVOKE ALL ON public.security_visitor_entries FROM anon, authenticated;
REVOKE ALL ON public.security_visitor_entry_events FROM anon, authenticated;
REVOKE ALL ON public.security_round_assignments FROM anon, authenticated;
REVOKE ALL ON public.security_round_observations FROM anon, authenticated;
REVOKE ALL ON public.security_incident_actors FROM anon, authenticated;
REVOKE ALL ON public.security_incident_evidence_versions FROM anon, authenticated;
REVOKE ALL ON public.security_retention_policies FROM anon, authenticated;
REVOKE ALL ON public.facility_work_order_types FROM anon, authenticated;
REVOKE ALL ON public.facility_work_orders FROM anon, authenticated;
REVOKE ALL ON public.facility_work_order_events FROM anon, authenticated;
REVOKE ALL ON public.facility_work_order_safety_decisions FROM anon, authenticated;

DROP POLICY IF EXISTS security_entry_procedures_deny_direct ON public.security_entry_procedures;
CREATE POLICY security_entry_procedures_deny_direct ON public.security_entry_procedures
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_visitor_entries_deny_direct ON public.security_visitor_entries;
CREATE POLICY security_visitor_entries_deny_direct ON public.security_visitor_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_visitor_entry_events_deny_direct ON public.security_visitor_entry_events;
CREATE POLICY security_visitor_entry_events_deny_direct ON public.security_visitor_entry_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_round_assignments_deny_direct ON public.security_round_assignments;
CREATE POLICY security_round_assignments_deny_direct ON public.security_round_assignments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_round_observations_deny_direct ON public.security_round_observations;
CREATE POLICY security_round_observations_deny_direct ON public.security_round_observations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_incident_actors_deny_direct ON public.security_incident_actors;
CREATE POLICY security_incident_actors_deny_direct ON public.security_incident_actors
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_incident_evidence_versions_deny_direct ON public.security_incident_evidence_versions;
CREATE POLICY security_incident_evidence_versions_deny_direct ON public.security_incident_evidence_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_retention_policies_deny_direct ON public.security_retention_policies;
CREATE POLICY security_retention_policies_deny_direct ON public.security_retention_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS facility_work_order_types_deny_direct ON public.facility_work_order_types;
CREATE POLICY facility_work_order_types_deny_direct ON public.facility_work_order_types
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS facility_work_orders_deny_direct ON public.facility_work_orders;
CREATE POLICY facility_work_orders_deny_direct ON public.facility_work_orders
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS facility_work_order_events_deny_direct ON public.facility_work_order_events;
CREATE POLICY facility_work_order_events_deny_direct ON public.facility_work_order_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS facility_work_order_safety_decisions_deny_direct ON public.facility_work_order_safety_decisions;
CREATE POLICY facility_work_order_safety_decisions_deny_direct ON public.facility_work_order_safety_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;

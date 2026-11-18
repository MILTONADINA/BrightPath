-- BPB-ALUMNI-EVENT-MODEL (feature 46): versioned alumni events, registration
-- policies, validated locations, reservation lifecycle with append-only
-- transitions, per-guest reservations, check-in evidence, attendance
-- decisions and accommodation projections (FR-001..FR-011).
--
-- Expand only: legacy alumni_events columns (event_date, location,
-- max_attendees) and alumni_event_registrations stay untouched; the backfill
-- and contract steps ship later with their own mutation proof. Every new
-- table carries tenant_id and the ADR-006 leaf organization_id. The backend
-- reaches these tables only as service_role and predicates tenant and leaf
-- on every query; RLS is the independent defence, so direct client access
-- is denied outright (no client policy grants anything).

ALTER TABLE public.alumni_events
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS model_state text,
  ADD COLUMN IF NOT EXISTS current_version integer,
  ADD COLUMN IF NOT EXISTS published_version integer,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.alumni_events
  DROP CONSTRAINT IF EXISTS alumni_events_model_state_check;
ALTER TABLE public.alumni_events
  ADD CONSTRAINT alumni_events_model_state_check CHECK (
    model_state IS NULL
    OR (model_state IN ('DRAFT', 'PUBLISHED', 'ARCHIVED') AND organization_id IS NOT NULL AND current_version >= 1)
  );

CREATE INDEX IF NOT EXISTS idx_alumni_events_leaf
  ON public.alumni_events (tenant_id, organization_id, id);

CREATE TABLE IF NOT EXISTS public.alumni_event_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  title varchar(255) NOT NULL,
  event_type varchar(80) NOT NULL,
  description text,
  local_start varchar(16) CHECK (local_start IS NULL OR local_start ~ '^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$'),
  local_end varchar(16) CHECK (local_end IS NULL OR local_end ~ '^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$'),
  timezone varchar(100),
  timezone_calendar_version text,
  start_utc timestamptz,
  end_utc timestamptz,
  location_ref_id uuid,
  audience_rule_version text NOT NULL,
  policy_version_id uuid,
  fee_obligation_ref uuid,
  provider_session_ref uuid,
  state text NOT NULL CHECK (state IN ('DRAFT', 'PUBLISHED', 'SUPERSEDED')),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  publish_intent_id uuid,
  publish_digest text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CONSTRAINT alumni_event_versions_event_version_key UNIQUE (event_id, version),
  CONSTRAINT alumni_event_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_versions_interval_order CHECK (start_utc IS NULL OR end_utc IS NULL OR end_utc > start_utc),
  CONSTRAINT alumni_event_versions_published_contract CHECK (
    state <> 'PUBLISHED' OR (
      start_utc IS NOT NULL AND end_utc IS NOT NULL AND timezone IS NOT NULL
      AND timezone_calendar_version IS NOT NULL AND location_ref_id IS NOT NULL
      AND policy_version_id IS NOT NULL
    )
  )
);

CREATE TABLE IF NOT EXISTS public.alumni_event_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('SCHOOL_VENUE', 'EXTERNAL')),
  venue_ref uuid,
  display_name varchar(200) NOT NULL,
  validated_at timestamptz,
  validation_method text NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_locations_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.alumni_event_registration_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  policy_family_id uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  capacity integer NOT NULL CHECK (capacity >= 1),
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  waitlist_enabled boolean NOT NULL,
  hold_minutes integer NOT NULL CHECK (hold_minutes >= 0),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_registration_policies_family_version_key UNIQUE (policy_family_id, version),
  CONSTRAINT alumni_event_registration_policies_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_registration_policies_window_order CHECK (window_end > window_start)
);

CREATE TABLE IF NOT EXISTS public.alumni_event_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE RESTRICT,
  event_version integer NOT NULL CHECK (event_version >= 1),
  alumni_id uuid NOT NULL REFERENCES public.alumni(id) ON DELETE RESTRICT,
  state text NOT NULL CHECK (state IN ('requested', 'capacity_held', 'registered', 'waitlisted', 'cancelled', 'expired', 'corrected')),
  receipt_id uuid NOT NULL DEFAULT gen_random_uuid(),
  policy_version_id uuid,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  received_at_utc timestamptz NOT NULL,
  received_local text NOT NULL,
  timezone_calendar_version text NOT NULL,
  source text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_reservations_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.alumni_event_reservation_transitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  reservation_id uuid NOT NULL REFERENCES public.alumni_event_reservations(id) ON DELETE RESTRICT,
  guest_id uuid,
  event_version integer NOT NULL CHECK (event_version >= 1),
  from_state text,
  to_state text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('TRANSITION', 'VERSION_CARRIED', 'LEGACY')),
  receipt_id uuid NOT NULL DEFAULT gen_random_uuid(),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  occurred_at timestamptz NOT NULL,
  occurred_local text NOT NULL,
  timezone_calendar_version text NOT NULL,
  source text NOT NULL,
  actor_id uuid
);

CREATE TABLE IF NOT EXISTS public.alumni_event_guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE RESTRICT,
  reservation_id uuid NOT NULL REFERENCES public.alumni_event_reservations(id) ON DELETE RESTRICT,
  display_name varchar(120) NOT NULL,
  consent_ref uuid NOT NULL,
  safeguarding_ref uuid,
  guest_policy_version text NOT NULL,
  state text NOT NULL CHECK (state IN ('reserved', 'waitlisted', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.alumni_event_check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE RESTRICT,
  event_version integer NOT NULL CHECK (event_version >= 1),
  reservation_id uuid NOT NULL REFERENCES public.alumni_event_reservations(id) ON DELETE RESTRICT,
  guest_id uuid REFERENCES public.alumni_event_guests(id) ON DELETE RESTRICT,
  participant_key uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('EVIDENCE', 'CORRECTION')),
  corrects_id uuid REFERENCES public.alumni_event_check_ins(id) ON DELETE RESTRICT,
  correction_reason varchar(500),
  actor_id uuid,
  device_ref varchar(120),
  occurred_at timestamptz NOT NULL,
  occurred_local text NOT NULL,
  timezone_calendar_version text NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_check_ins_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_check_ins_correction_shape CHECK (
    (kind = 'EVIDENCE' AND corrects_id IS NULL) OR (kind = 'CORRECTION' AND corrects_id IS NOT NULL AND correction_reason IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.alumni_event_attendance_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE RESTRICT,
  event_version integer NOT NULL CHECK (event_version >= 1),
  reservation_id uuid NOT NULL REFERENCES public.alumni_event_reservations(id) ON DELETE RESTRICT,
  guest_id uuid REFERENCES public.alumni_event_guests(id) ON DELETE RESTRICT,
  participant_key uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('ATTENDED', 'NO_SHOW')),
  reason varchar(500) NOT NULL,
  evidence_check_in_id uuid REFERENCES public.alumni_event_check_ins(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  decided_by uuid,
  decided_at timestamptz NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_attendance_decisions_version_key UNIQUE (tenant_id, event_id, participant_key, version),
  CONSTRAINT alumni_event_attendance_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_attendance_decisions_evidence CHECK (decision <> 'ATTENDED' OR evidence_check_in_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.alumni_event_accommodations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  reservation_id uuid NOT NULL REFERENCES public.alumni_event_reservations(id) ON DELETE RESTRICT,
  operational_adjustment varchar(200) NOT NULL,
  restricted_basis_id uuid,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_accommodations_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.alumni_event_accommodation_bases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  reservation_id uuid NOT NULL REFERENCES public.alumni_event_reservations(id) ON DELETE RESTRICT,
  basis text NOT NULL,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Scope and history indexes.
CREATE INDEX IF NOT EXISTS idx_alumni_event_versions_scope
  ON public.alumni_event_versions (tenant_id, organization_id, event_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_locations_scope
  ON public.alumni_event_locations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_registration_policies_scope
  ON public.alumni_event_registration_policies (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_reservations_scope
  ON public.alumni_event_reservations (tenant_id, organization_id, event_id, state);
CREATE INDEX IF NOT EXISTS idx_alumni_event_reservations_alumni
  ON public.alumni_event_reservations (alumni_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_reservation_transitions_history
  ON public.alumni_event_reservation_transitions (tenant_id, reservation_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_alumni_event_guests_scope
  ON public.alumni_event_guests (tenant_id, organization_id, event_id, state);
CREATE INDEX IF NOT EXISTS idx_alumni_event_guests_reservation
  ON public.alumni_event_guests (reservation_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_check_ins_participant
  ON public.alumni_event_check_ins (tenant_id, event_id, participant_key);
CREATE INDEX IF NOT EXISTS idx_alumni_event_accommodations_reservation
  ON public.alumni_event_accommodations (tenant_id, reservation_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_accommodation_bases_reservation
  ON public.alumni_event_accommodation_bases (tenant_id, reservation_id);

-- FR-007/FR-008: one active place per (tenant, event version, alumnus) AND per
-- (tenant, leaf, event, alumnus) across versions; cancelled/expired rows stay.
CREATE UNIQUE INDEX IF NOT EXISTS alumni_event_reservations_one_active_per_version
  ON public.alumni_event_reservations (tenant_id, event_id, event_version, alumni_id)
  WHERE state IN ('requested', 'capacity_held', 'registered', 'waitlisted');
CREATE UNIQUE INDEX IF NOT EXISTS alumni_event_reservations_one_active_per_event
  ON public.alumni_event_reservations (tenant_id, organization_id, event_id, alumni_id)
  WHERE state IN ('requested', 'capacity_held', 'registered', 'waitlisted');

-- A transition is recorded once per reservation, intent, target state and guest.
CREATE UNIQUE INDEX IF NOT EXISTS alumni_event_reservation_transitions_once
  ON public.alumni_event_reservation_transitions (
    reservation_id, intent_id, to_state, COALESCE(guest_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

-- FR-009: one correction per piece of evidence.
CREATE UNIQUE INDEX IF NOT EXISTS alumni_event_check_ins_one_correction
  ON public.alumni_event_check_ins (corrects_id)
  WHERE kind = 'CORRECTION';

-- RLS on; direct client access denied (static statements per table).
ALTER TABLE public.alumni_event_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_versions FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_versions_deny_direct" ON public.alumni_event_versions;
CREATE POLICY "alumni_event_versions_deny_direct" ON public.alumni_event_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_locations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_locations FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_locations_deny_direct" ON public.alumni_event_locations;
CREATE POLICY "alumni_event_locations_deny_direct" ON public.alumni_event_locations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_registration_policies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_registration_policies FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_registration_policies_deny_direct" ON public.alumni_event_registration_policies;
CREATE POLICY "alumni_event_registration_policies_deny_direct" ON public.alumni_event_registration_policies
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_reservations FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_reservations_deny_direct" ON public.alumni_event_reservations;
CREATE POLICY "alumni_event_reservations_deny_direct" ON public.alumni_event_reservations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_reservation_transitions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_reservation_transitions FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_reservation_transitions_deny_direct" ON public.alumni_event_reservation_transitions;
CREATE POLICY "alumni_event_reservation_transitions_deny_direct" ON public.alumni_event_reservation_transitions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_guests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_guests FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_guests_deny_direct" ON public.alumni_event_guests;
CREATE POLICY "alumni_event_guests_deny_direct" ON public.alumni_event_guests
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_check_ins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_check_ins FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_check_ins_deny_direct" ON public.alumni_event_check_ins;
CREATE POLICY "alumni_event_check_ins_deny_direct" ON public.alumni_event_check_ins
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_attendance_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_attendance_decisions FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_attendance_decisions_deny_direct" ON public.alumni_event_attendance_decisions;
CREATE POLICY "alumni_event_attendance_decisions_deny_direct" ON public.alumni_event_attendance_decisions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_accommodations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_accommodations FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_accommodations_deny_direct" ON public.alumni_event_accommodations;
CREATE POLICY "alumni_event_accommodations_deny_direct" ON public.alumni_event_accommodations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_event_accommodation_bases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.alumni_event_accommodation_bases FROM anon, authenticated;
DROP POLICY IF EXISTS "alumni_event_accommodation_bases_deny_direct" ON public.alumni_event_accommodation_bases;
CREATE POLICY "alumni_event_accommodation_bases_deny_direct" ON public.alumni_event_accommodation_bases
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMENT ON TABLE public.alumni_event_accommodation_bases IS
  'Restricted partition: protected accommodation/dietary basis. Read only through the alumni.event.accommodation.basis.read capability; every read is audited (alumni.accommodation.read).';
COMMENT ON TABLE public.alumni_event_reservation_transitions IS
  'Append-only reservation history (FR-007/FR-008). Rows are never updated or deleted by the application.';

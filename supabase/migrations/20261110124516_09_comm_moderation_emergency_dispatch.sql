-- features/feature-09 round migration: moderation restriction/restoration, emergency
-- incidents, and provider dispatch truth + quiet-hours policy. One transaction.
-- Static per-table RLS with deny-direct policies; no DO/EXECUTE loops.

BEGIN;

-- ============================================================
-- Part A (FR-010, FR-009, US-09.2): moderation restriction and restoration
-- ============================================================
-- BP-COMMS-MODERATION-RESTRICT-001, BP-COMMS-MODERATION-RESTORE-001
-- (features/feature-09 FR-010, FR-009, US-09.2). Adds the RESTRICTION and RESTORATION
-- step kinds to the append-only moderation case, the restriction terms (scope, reason
-- on the step, duration/expiry, conditions, notice, appeal retained) and the recorded
-- remedies of a restoration with the result of the recheck made for each one. A remedy
-- whose access was revoked is recorded as not restored; no participant, block,
-- relationship or file row is ever written from here. Restriction and remedy rows are
-- append-only, like the steps, so the original evidence and decisions survive.
-- The communication tables carry no school column (conversations, reports and steps are
-- tenant-scoped today); organization_id is an open question recorded for the integrator.

-- 1. The step kind check gains RESTRICTION and RESTORATION (the inline check of
--    20261110175028 is named comm_moderation_steps_kind_check by PostgreSQL).
ALTER TABLE public.comm_moderation_steps
  DROP CONSTRAINT IF EXISTS comm_moderation_steps_kind_check;
ALTER TABLE public.comm_moderation_steps
  ADD CONSTRAINT comm_moderation_steps_kind_check
  CHECK (kind IN ('TRIAGE', 'DECISION', 'RESTRICTION', 'APPEAL', 'OUTCOME', 'RESTORATION'));

-- 2. Restriction terms, one row per RESTRICTION step.
CREATE TABLE IF NOT EXISTS public.comm_moderation_restrictions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  step_id           uuid NOT NULL REFERENCES public.comm_moderation_steps(id) ON DELETE RESTRICT,
  report_id         uuid NOT NULL REFERENCES public.comm_message_reports(id) ON DELETE RESTRICT,
  decision_step_id  uuid NOT NULL REFERENCES public.comm_moderation_steps(id) ON DELETE RESTRICT,
  subject_id        uuid NOT NULL,
  conversation_id   uuid NOT NULL,
  message_id        uuid NOT NULL,
  scope             text NOT NULL CHECK (scope IN ('message', 'conversation_send')),
  conditions        text NOT NULL CHECK (char_length(conditions) BETWEEN 1 AND 1000),
  notice            text NOT NULL CHECK (char_length(notice) BETWEEN 1 AND 1000),
  starts_at         timestamptz NOT NULL,
  expires_at        timestamptz NOT NULL,
  appeal_available  boolean NOT NULL DEFAULT true CHECK (appeal_available),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_moderation_restrictions_interval_check CHECK (expires_at > starts_at),
  CONSTRAINT comm_moderation_restrictions_step_key UNIQUE (tenant_id, step_id)
);

CREATE INDEX IF NOT EXISTS comm_moderation_restrictions_case_idx
  ON public.comm_moderation_restrictions (tenant_id, report_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS comm_moderation_restrictions_subject_idx
  ON public.comm_moderation_restrictions (tenant_id, subject_id, expires_at);

-- 3. Remedies recorded by a RESTORATION step, each with its recheck result.
CREATE TABLE IF NOT EXISTS public.comm_moderation_remedies (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  step_id      uuid NOT NULL REFERENCES public.comm_moderation_steps(id) ON DELETE RESTRICT,
  report_id    uuid NOT NULL REFERENCES public.comm_message_reports(id) ON DELETE RESTRICT,
  ordinal      integer NOT NULL CHECK (ordinal BETWEEN 0 AND 19),
  remedy_kind  text NOT NULL CHECK (remedy_kind IN
                 ('participant_access', 'message_visibility', 'file_access', 'recipient_relationship')),
  target_ref   uuid NOT NULL,
  purpose      text CHECK (purpose IS NULL OR purpose IN
                 ('guardian_messaging', 'payer_notices', 'pickup_coordination', 'emergency_contact')),
  result       text NOT NULL CHECK (result IN
                 ('restored', 'not_restored_access_revoked', 'not_restored_not_in_case')),
  checked_at   timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_moderation_remedies_purpose_required
    CHECK (remedy_kind <> 'recipient_relationship' OR purpose IS NOT NULL),
  CONSTRAINT comm_moderation_remedies_target_key UNIQUE (tenant_id, step_id, remedy_kind, target_ref),
  CONSTRAINT comm_moderation_remedies_ordinal_key UNIQUE (tenant_id, step_id, ordinal)
);

CREATE INDEX IF NOT EXISTS comm_moderation_remedies_case_idx
  ON public.comm_moderation_remedies (tenant_id, report_id);

-- 4. Append-only: neither table is ever updated or deleted.
CREATE OR REPLACE FUNCTION public.comm_moderation_effects_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS comm_moderation_restrictions_no_update ON public.comm_moderation_restrictions;
CREATE TRIGGER comm_moderation_restrictions_no_update
  BEFORE UPDATE OR DELETE ON public.comm_moderation_restrictions
  FOR EACH ROW EXECUTE FUNCTION public.comm_moderation_effects_append_only();

DROP TRIGGER IF EXISTS comm_moderation_remedies_no_update ON public.comm_moderation_remedies;
CREATE TRIGGER comm_moderation_remedies_no_update
  BEFORE UPDATE OR DELETE ON public.comm_moderation_remedies
  FOR EACH ROW EXECUTE FUNCTION public.comm_moderation_effects_append_only();

-- 5. Client roles get no direct access; the NestJS backend (service_role) is the only
--    reader and writer and predicates every query on tenant.
ALTER TABLE public.comm_moderation_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comm_moderation_remedies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_moderation_restrictions_deny_direct ON public.comm_moderation_restrictions;
CREATE POLICY comm_moderation_restrictions_deny_direct ON public.comm_moderation_restrictions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS comm_moderation_remedies_deny_direct ON public.comm_moderation_remedies;
CREATE POLICY comm_moderation_remedies_deny_direct ON public.comm_moderation_remedies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);


-- ============================================================
-- Part B (FR-003, US-09.3): emergency incident workflow
-- ============================================================
-- BP-COMMS-EMERGENCY-001 (features/feature-09 FR-003, US-09.3). The separately activated
-- emergency communication workflow. An incident is created by an INITIATE step and moves
-- only through append-only steps: CONFIRM (a second, distinct person) or EXCEPTION (a
-- recorded reason), ESCALATE (named recipients plus a manual fallback reference),
-- ACKNOWLEDGE (the authenticated recipient's own act; never push or provider
-- acceptance), CANCEL (false-alert containment; stops further escalation) and CLOSE
-- (after-action reference). Both tables are tenant- and school-scoped. The workflow is
-- not admitted by any release profile: the tables exist, the operations stay disabled.
-- OPEN (LB-07-SCHOOL-FACTS, LB-08): emergency authority holders, templates, legal basis.

CREATE TABLE IF NOT EXISTS public.comm_emergency_incidents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  initiated_by     uuid NOT NULL,
  authority_refs   text[] NOT NULL CHECK (cardinality(authority_refs) BETWEEN 1 AND 10),
  purpose_code     text NOT NULL CHECK (char_length(purpose_code) BETWEEN 1 AND 64),
  template_key     text CHECK (template_key IS NULL OR char_length(template_key) BETWEEN 1 AND 64),
  state            text NOT NULL DEFAULT 'initiated'
                   CHECK (state IN ('initiated', 'confirmed', 'escalated', 'acknowledged', 'cancelled', 'closed')),
  confirmations    integer NOT NULL DEFAULT 0 CHECK (confirmations >= 0),
  exception_reason text CHECK (exception_reason IS NULL OR char_length(exception_reason) BETWEEN 10 AND 1000),
  after_action_ref text CHECK (after_action_ref IS NULL OR char_length(after_action_ref) BETWEEN 1 AND 200),
  closed_at        timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  -- Escalation or acknowledgement needs a second confirmer or a recorded exception.
  CONSTRAINT comm_emergency_incidents_confirmed_chk CHECK (
    state NOT IN ('escalated', 'acknowledged')
    OR confirmations >= 1
    OR exception_reason IS NOT NULL
  ),
  -- A closed incident carries its after-action reference.
  CONSTRAINT comm_emergency_incidents_closed_chk CHECK (
    state <> 'closed' OR (after_action_ref IS NOT NULL AND closed_at IS NOT NULL)
  ),
  CONSTRAINT comm_emergency_incidents_scope_key UNIQUE (tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS comm_emergency_incidents_open_idx
  ON public.comm_emergency_incidents (tenant_id, organization_id, state, created_at);

CREATE TABLE IF NOT EXISTS public.comm_emergency_steps (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  incident_id         uuid NOT NULL,
  seq                 integer NOT NULL CHECK (seq >= 1),
  kind                text NOT NULL
                      CHECK (kind IN ('INITIATE', 'CONFIRM', 'EXCEPTION', 'ESCALATE', 'ACKNOWLEDGE', 'CANCEL', 'CLOSE')),
  actor_id            uuid NOT NULL,
  capability          text,
  reason              text CHECK (reason IS NULL OR char_length(reason) BETWEEN 1 AND 1000),
  recipient_ids       uuid[] NOT NULL DEFAULT '{}' CHECK (cardinality(recipient_ids) <= 100),
  manual_fallback_ref text CHECK (manual_fallback_ref IS NULL OR char_length(manual_fallback_ref) BETWEEN 1 AND 200),
  after_action_ref    text CHECK (after_action_ref IS NULL OR char_length(after_action_ref) BETWEEN 1 AND 200),
  ack_source          text,
  template_key        text CHECK (template_key IS NULL OR char_length(template_key) BETWEEN 1 AND 64),
  intent_id           uuid NOT NULL,
  request_digest      text NOT NULL CHECK (char_length(request_digest) = 64),
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_emergency_steps_incident_fkey
    FOREIGN KEY (tenant_id, organization_id, incident_id)
    REFERENCES public.comm_emergency_incidents (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT comm_emergency_steps_seq_key UNIQUE (tenant_id, organization_id, incident_id, seq),
  CONSTRAINT comm_emergency_steps_intent_key UNIQUE (tenant_id, organization_id, actor_id, intent_id),
  -- Every step but an acknowledgement records the capability the actor held.
  CONSTRAINT comm_emergency_steps_capability_chk CHECK (
    (kind = 'ACKNOWLEDGE' AND capability IS NULL) OR (kind <> 'ACKNOWLEDGE' AND capability IS NOT NULL)
  ),
  -- An acknowledgement is only the authenticated recipient's own act.
  CONSTRAINT comm_emergency_steps_ack_chk CHECK (
    (kind = 'ACKNOWLEDGE' AND ack_source = 'recipient_authenticated')
    OR (kind <> 'ACKNOWLEDGE' AND ack_source IS NULL)
  ),
  CONSTRAINT comm_emergency_steps_reason_chk CHECK (
    kind NOT IN ('EXCEPTION', 'CANCEL') OR reason IS NOT NULL
  ),
  CONSTRAINT comm_emergency_steps_escalate_chk CHECK (
    kind <> 'ESCALATE' OR (manual_fallback_ref IS NOT NULL AND cardinality(recipient_ids) >= 1)
  ),
  CONSTRAINT comm_emergency_steps_close_chk CHECK (
    kind <> 'CLOSE' OR after_action_ref IS NOT NULL
  )
);

-- One acknowledgement per recipient per incident.
CREATE UNIQUE INDEX IF NOT EXISTS comm_emergency_steps_one_ack_idx
  ON public.comm_emergency_steps (tenant_id, organization_id, incident_id, actor_id)
  WHERE kind = 'ACKNOWLEDGE';

CREATE INDEX IF NOT EXISTS comm_emergency_steps_incident_idx
  ON public.comm_emergency_steps (tenant_id, organization_id, incident_id, seq);

CREATE OR REPLACE FUNCTION public.comm_emergency_steps_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'comm_emergency_steps is append-only' USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS comm_emergency_steps_no_update ON public.comm_emergency_steps;
CREATE TRIGGER comm_emergency_steps_no_update
  BEFORE UPDATE OR DELETE ON public.comm_emergency_steps
  FOR EACH ROW EXECUTE FUNCTION public.comm_emergency_steps_append_only();

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant and school.
ALTER TABLE public.comm_emergency_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comm_emergency_steps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_emergency_incidents_deny_direct ON public.comm_emergency_incidents;
CREATE POLICY comm_emergency_incidents_deny_direct ON public.comm_emergency_incidents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS comm_emergency_steps_deny_direct ON public.comm_emergency_steps;
CREATE POLICY comm_emergency_steps_deny_direct ON public.comm_emergency_steps
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);


-- ============================================================
-- Part C (FR-013, US-09.4, FR-026): provider status truth and quiet hours
-- ============================================================
-- BP-COMMS-PROVIDER-CHANNEL-001 (features/feature-09 FR-013, FR-014, FR-026 AC-006).
-- One provider operation, one truthful outcome.
--
-- comm_outbox gains:
--   provider, provider_account_ref  account provenance, recorded at the effect marker
--   attempt                         effect attempts (a retry is a new claim + full recheck)
--   not_before                      quiet-hours deferral: the claim skips the row until then
--   delivery_state                  only an authenticated delivery report sets it, only
--                                   on an accepted row; nothing ever sets a read state
--   status_resolved_at              when an authenticated provider status resolved the row
--   cost_minor, cost_currency       exact cost in ISO 4217 minor units, or both NULL
-- A provider reference is unique per provider account.
--
-- comm_provider_status_events: one row per verified provider status event; the unique
-- (provider, provider_account_ref, event_ref) key is the replay protection. Catalogue
-- class 'provider-ingress': tenant and school are server-derived from the matched
-- outbox row and are NULL only for an event that matched no operation.
--
-- comm_quiet_hours_policies: the school's signed quiet-hours policy per channel
-- (LB-07 Option A), with its own IANA time zone. No row means no signed policy, and
-- the dispatch worker then suppresses: no window or zone is ever defaulted.

ALTER TABLE public.comm_outbox
  ADD COLUMN IF NOT EXISTS provider             text,
  ADD COLUMN IF NOT EXISTS provider_account_ref text,
  ADD COLUMN IF NOT EXISTS attempt              integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS not_before           timestamptz,
  ADD COLUMN IF NOT EXISTS delivery_state       text,
  ADD COLUMN IF NOT EXISTS status_resolved_at   timestamptz,
  ADD COLUMN IF NOT EXISTS cost_minor           numeric(20, 0),
  ADD COLUMN IF NOT EXISTS cost_currency        char(3);

ALTER TABLE public.comm_outbox
  DROP CONSTRAINT IF EXISTS comm_outbox_attempt_check;
ALTER TABLE public.comm_outbox
  ADD CONSTRAINT comm_outbox_attempt_check CHECK (attempt >= 0);

ALTER TABLE public.comm_outbox
  DROP CONSTRAINT IF EXISTS comm_outbox_delivery_state_check;
ALTER TABLE public.comm_outbox
  ADD CONSTRAINT comm_outbox_delivery_state_check CHECK (
    delivery_state IS NULL
    OR (delivery_state IN ('delivered', 'undelivered') AND state = 'accepted')
  );

ALTER TABLE public.comm_outbox
  DROP CONSTRAINT IF EXISTS comm_outbox_cost_check;
ALTER TABLE public.comm_outbox
  ADD CONSTRAINT comm_outbox_cost_check CHECK (
    (cost_minor IS NULL AND cost_currency IS NULL)
    OR (cost_minor IS NOT NULL AND cost_minor >= 0
        AND cost_currency ~ '^[A-Z]{3}$')
  );

ALTER TABLE public.comm_outbox
  DROP CONSTRAINT IF EXISTS comm_outbox_provider_check;
ALTER TABLE public.comm_outbox
  ADD CONSTRAINT comm_outbox_provider_check CHECK (
    (provider IS NULL OR char_length(provider) BETWEEN 1 AND 40)
    AND (provider_account_ref IS NULL OR char_length(provider_account_ref) BETWEEN 1 AND 200)
  );

CREATE UNIQUE INDEX IF NOT EXISTS comm_outbox_provider_reference_key
  ON public.comm_outbox (provider, provider_account_ref, provider_reference)
  WHERE provider IS NOT NULL
    AND provider_account_ref IS NOT NULL
    AND provider_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS comm_outbox_dispatch_idx
  ON public.comm_outbox (tenant_id, organization_id, batch_intent_id, created_at);

CREATE INDEX IF NOT EXISTS comm_outbox_indeterminate_idx
  ON public.comm_outbox (channel, updated_at)
  WHERE state = 'indeterminate';

CREATE TABLE IF NOT EXISTS public.comm_provider_status_events (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  outbox_id            uuid REFERENCES public.comm_outbox(id) ON DELETE RESTRICT,
  provider             text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 40),
  provider_account_ref text NOT NULL CHECK (char_length(provider_account_ref) BETWEEN 1 AND 200),
  event_ref            text NOT NULL CHECK (char_length(event_ref) BETWEEN 1 AND 200),
  status               text NOT NULL
    CHECK (status IN ('accepted', 'delivered', 'undelivered', 'rejected', 'unknown')),
  outcome              text NOT NULL CHECK (outcome IN ('applied', 'recorded')),
  reason               text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 64),
  occurred_at          timestamptz NOT NULL,
  received_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_provider_status_events_replay_key
    UNIQUE (provider, provider_account_ref, event_ref),
  CONSTRAINT comm_provider_status_events_scope_check CHECK (
    (outbox_id IS NULL AND tenant_id IS NULL AND organization_id IS NULL)
    OR (outbox_id IS NOT NULL AND tenant_id IS NOT NULL AND organization_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS comm_provider_status_events_outbox_idx
  ON public.comm_provider_status_events (tenant_id, organization_id, outbox_id, received_at);

CREATE TABLE IF NOT EXISTS public.comm_quiet_hours_policies (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  channel         text NOT NULL CHECK (channel IN ('sms', 'email', 'push', 'in_app')),
  version         integer NOT NULL CHECK (version >= 1),
  window_kind     text NOT NULL CHECK (window_kind IN ('none', 'daily')),
  start_minute    integer CHECK (start_minute BETWEEN 0 AND 1439),
  end_minute      integer CHECK (end_minute BETWEEN 0 AND 1439),
  timezone        varchar(100) NOT NULL CHECK (char_length(timezone) BETWEEN 1 AND 100),
  signed_off_by   uuid NOT NULL,
  signed_off_at   timestamptz NOT NULL,
  effective_from  timestamptz NOT NULL,
  effective_to    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_quiet_hours_policies_version_key
    UNIQUE (tenant_id, organization_id, channel, version),
  CONSTRAINT comm_quiet_hours_policies_window_check CHECK (
    (window_kind = 'none' AND start_minute IS NULL AND end_minute IS NULL)
    OR (window_kind = 'daily' AND start_minute IS NOT NULL AND end_minute IS NOT NULL
        AND start_minute <> end_minute)
  ),
  CONSTRAINT comm_quiet_hours_policies_interval_check CHECK (
    effective_to IS NULL OR effective_to > effective_from
  )
);

CREATE INDEX IF NOT EXISTS comm_quiet_hours_policies_lookup_idx
  ON public.comm_quiet_hours_policies (tenant_id, organization_id, channel, version DESC);

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates tenant and school on every tenant-scoped query.
ALTER TABLE public.comm_provider_status_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_provider_status_events_deny_direct ON public.comm_provider_status_events;
CREATE POLICY comm_provider_status_events_deny_direct ON public.comm_provider_status_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.comm_quiet_hours_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_quiet_hours_policies_deny_direct ON public.comm_quiet_hours_policies;
CREATE POLICY comm_quiet_hours_policies_deny_direct ON public.comm_quiet_hours_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Status events and signed policies are append-only evidence.
REVOKE UPDATE, DELETE ON public.comm_provider_status_events FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.comm_quiet_hours_policies FROM anon, authenticated;


COMMIT;

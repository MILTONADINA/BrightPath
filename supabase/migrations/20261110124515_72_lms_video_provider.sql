-- BPB-LMS-VIDEO-PROVIDER (feature 72) FR-001 / US-72.1 and FR-005 / US-72.5.
--
-- The separate integration partition for live video lessons. Provider account,
-- session, join, participation and recording identities and state live ONLY in
-- these tables, each with its own RLS. Course-material and timetable rows hold
-- opaque lesson references only; no table here (or anywhere) stores a join URL,
-- a meeting password or a raw recording/storage URL. Opaque reference columns
-- carry a static CHECK that rejects anything URL-shaped.
--
-- Every table carries tenant_id and the ADR-006 leaf organization_id with
-- composite same-scope foreign keys; a NULL organization_id is never allowed.
-- The backend connects as service_role and bypasses RLS, so every backend query
-- predicates tenant_id AND organization_id explicitly; RLS here denies direct
-- client access (anon, authenticated) entirely.
--
-- lms_video_provider_profiles is a projection of evidence only. Whether the
-- admitted signed release profile (ADR-007) lists an operation is NOT a column:
-- no row can enable an operation the signed profile does not list.
--
-- Expand-only (rollout step 1/2): new empty tables, no change to existing rows.
-- Down path (manual, only before any row is written):
--   DROP TABLE public.lms_video_callback_holds,
--     public.lms_recordings, public.lms_recording_authorizations,
--     public.lms_participation_evidence, public.lms_join_grants,
--     public.lms_provider_sessions, public.lms_lessons,
--     public.lms_video_provider_profiles;
BEGIN;

-- ------------------------------------------------ provider approval profile

CREATE TABLE IF NOT EXISTS public.lms_video_provider_profiles (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id             uuid NOT NULL,
  operation                   text NOT NULL CHECK (operation IN ('schedule', 'join', 'record')),
  provider_ref                text NULL CHECK (provider_ref IS NULL OR (char_length(provider_ref) <= 128 AND provider_ref !~ '://')),
  account_ref                 text NULL CHECK (account_ref IS NULL OR (char_length(account_ref) <= 128 AND account_ref !~ '://')),
  country_code                text NULL CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  age_policy_ref              text NULL CHECK (age_policy_ref IS NULL OR (char_length(age_policy_ref) <= 128 AND age_policy_ref !~ '://')),
  privacy_evidence_ref        text NULL CHECK (privacy_evidence_ref IS NULL OR (char_length(privacy_evidence_ref) <= 128 AND privacy_evidence_ref !~ '://')),
  accessibility_evidence_ref  text NULL CHECK (accessibility_evidence_ref IS NULL OR (char_length(accessibility_evidence_ref) <= 128 AND accessibility_evidence_ref !~ '://')),
  custody_ref                 text NULL CHECK (custody_ref IS NULL OR (char_length(custody_ref) <= 128 AND custody_ref !~ '://')),
  webhook_reconciliation_ref  text NULL CHECK (webhook_reconciliation_ref IS NULL OR (char_length(webhook_reconciliation_ref) <= 128 AND webhook_reconciliation_ref !~ '://')),
  outage_ref                  text NULL CHECK (outage_ref IS NULL OR (char_length(outage_ref) <= 128 AND outage_ref !~ '://')),
  residency_retention_ref     text NULL CHECK (residency_retention_ref IS NULL OR (char_length(residency_retention_ref) <= 128 AND residency_retention_ref !~ '://')),
  cost_owner_ref              text NULL CHECK (cost_owner_ref IS NULL OR (char_length(cost_owner_ref) <= 128 AND cost_owner_ref !~ '://')),
  kill_switch_ref             text NULL CHECK (kill_switch_ref IS NULL OR (char_length(kill_switch_ref) <= 128 AND kill_switch_ref !~ '://')),
  kill_switch_tripped         boolean NOT NULL DEFAULT false,
  profile_version             integer NOT NULL DEFAULT 1 CHECK (profile_version >= 1),
  updated_by                  uuid NULL,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_video_provider_profiles_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT lms_video_provider_profiles_operation_key UNIQUE (tenant_id, organization_id, operation),
  CONSTRAINT lms_video_provider_profiles_scope_key UNIQUE (tenant_id, organization_id, id)
);

-- ------------------------------------------------------------- lessons

CREATE TABLE IF NOT EXISTS public.lms_lessons (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  class_id               uuid NOT NULL,
  subject_id             uuid NOT NULL,
  lesson_version         integer NOT NULL DEFAULT 1 CHECK (lesson_version >= 1),
  lesson_version_key     text NOT NULL CHECK (lesson_version_key ~ '^[0-9a-f]{64}$'),
  starts_at              timestamptz NOT NULL,
  ends_at                timestamptz NOT NULL,
  school_timezone        text NOT NULL CHECK (char_length(school_timezone) BETWEEN 1 AND 64),
  calendar_version       text NOT NULL CHECK (char_length(calendar_version) BETWEEN 1 AND 64),
  audience_rule_version  text NOT NULL CHECK (char_length(audience_rule_version) BETWEEN 1 AND 64),
  scheduling_teacher_id  uuid NOT NULL,
  assignment_version     text NOT NULL CHECK (char_length(assignment_version) BETWEEN 1 AND 128),
  supersedes_lesson_id   uuid NULL,
  status                 text NOT NULL DEFAULT 'scheduled'
                           CHECK (status IN ('scheduled', 'superseded', 'cancelled')),
  intent_id              uuid NOT NULL,
  request_digest         text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_lessons_interval_check CHECK (ends_at > starts_at),
  CONSTRAINT lms_lessons_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT lms_lessons_class_fk FOREIGN KEY (tenant_id, organization_id, class_id)
    REFERENCES public.classes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_lessons_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT lms_lessons_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_lessons_version_key UNIQUE (tenant_id, organization_id, lesson_version_key),
  CONSTRAINT lms_lessons_supersedes_fk FOREIGN KEY (tenant_id, organization_id, supersedes_lesson_id)
    REFERENCES public.lms_lessons (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_lms_lessons_scope_starts
  ON public.lms_lessons (tenant_id, organization_id, starts_at, id);

-- ---------------------------------------------------- provider sessions

CREATE TABLE IF NOT EXISTS public.lms_provider_sessions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  lesson_id             uuid NOT NULL,
  lesson_version        integer NOT NULL CHECK (lesson_version >= 1),
  idempotency_key       text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 1 AND 200 AND idempotency_key !~ '://'),
  provider_account_ref  text NOT NULL CHECK (char_length(provider_account_ref) <= 128 AND provider_account_ref !~ '://'),
  provider_session_ref  text NULL CHECK (provider_session_ref IS NULL OR (char_length(provider_session_ref) <= 128 AND provider_session_ref !~ '://')),
  reconciliation_state  text NOT NULL DEFAULT 'pending'
                          CHECK (reconciliation_state IN ('pending', 'indeterminate', 'reconciled', 'failed')),
  provider_state        text NULL CHECK (provider_state IS NULL OR provider_state ~ '^[a-z_]{1,32}$'),
  last_reconciled_at    timestamptz NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_provider_sessions_lesson_fk FOREIGN KEY (tenant_id, organization_id, lesson_id)
    REFERENCES public.lms_lessons (tenant_id, organization_id, id) ON DELETE RESTRICT,
  -- US-72.2: exactly one provider room per lesson version.
  CONSTRAINT lms_provider_sessions_lesson_version_key UNIQUE (tenant_id, lesson_id, lesson_version),
  CONSTRAINT lms_provider_sessions_idempotency_key UNIQUE (tenant_id, idempotency_key),
  CONSTRAINT lms_provider_sessions_scope_key UNIQUE (tenant_id, organization_id, id)
);

-- ---------------------------------------------------------- join grants

CREATE TABLE IF NOT EXISTS public.lms_join_grants (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  session_id           uuid NOT NULL,
  participant_user_id  uuid NOT NULL,
  -- Only the SHA-256 hex of the capability is stored; never the token or a URL.
  capability_hash      text NOT NULL CHECK (capability_hash ~ '^[0-9a-f]{64}$'),
  intent_id            uuid NOT NULL,
  issued_at            timestamptz NOT NULL DEFAULT now(),
  expires_at           timestamptz NOT NULL,
  consumed_at          timestamptz NULL,
  CONSTRAINT lms_join_grants_expiry_check
    CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '300 seconds'),
  CONSTRAINT lms_join_grants_session_fk FOREIGN KEY (tenant_id, organization_id, session_id)
    REFERENCES public.lms_provider_sessions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_join_grants_capability_key UNIQUE (capability_hash),
  CONSTRAINT lms_join_grants_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_join_grants_scope_key UNIQUE (tenant_id, organization_id, id)
);

-- ------------------------------------------------ participation evidence

CREATE TABLE IF NOT EXISTS public.lms_participation_evidence (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  session_id           uuid NOT NULL,
  participant_user_id  uuid NOT NULL,
  provider_event_id    text NOT NULL CHECK (char_length(provider_event_id) BETWEEN 1 AND 200 AND provider_event_id !~ '://'),
  event_kind           text NOT NULL CHECK (event_kind IN ('join', 'leave')),
  occurred_at          timestamptz NOT NULL,
  correlation_state    text NOT NULL CHECK (correlation_state IN ('accepted', 'participant_not_in_roster')),
  received_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_participation_evidence_session_fk FOREIGN KEY (tenant_id, organization_id, session_id)
    REFERENCES public.lms_provider_sessions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  -- FR-003: a replayed provider event id adds no new evidence.
  CONSTRAINT lms_participation_evidence_event_key UNIQUE (provider_event_id),
  CONSTRAINT lms_participation_evidence_scope_key UNIQUE (tenant_id, organization_id, id)
);

-- ------------------------------------------------ recording authorizations
-- One lawful-purpose / consent grant with its notice record (FR-004). The
-- latest grant for a lesson governs; a withdrawn grant stays as history.

CREATE TABLE IF NOT EXISTS public.lms_recording_authorizations (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  lesson_id              uuid NOT NULL,
  lawful_basis_ref       text NULL CHECK (lawful_basis_ref IS NULL OR (char_length(lawful_basis_ref) <= 128 AND lawful_basis_ref !~ '://')),
  notice_ref             text NULL CHECK (notice_ref IS NULL OR (char_length(notice_ref) <= 128 AND notice_ref !~ '://')),
  minor_protection_ref   text NULL CHECK (minor_protection_ref IS NULL OR (char_length(minor_protection_ref) <= 128 AND minor_protection_ref !~ '://')),
  retention_ref          text NULL CHECK (retention_ref IS NULL OR (char_length(retention_ref) <= 128 AND retention_ref !~ '://')),
  caption_ref            text NULL CHECK (caption_ref IS NULL OR (char_length(caption_ref) <= 128 AND caption_ref !~ '://')),
  provider_controls_ref  text NULL CHECK (provider_controls_ref IS NULL OR (char_length(provider_controls_ref) <= 128 AND provider_controls_ref !~ '://')),
  emergency_stop_ref     text NULL CHECK (emergency_stop_ref IS NULL OR (char_length(emergency_stop_ref) <= 128 AND emergency_stop_ref !~ '://')),
  granted_by             uuid NOT NULL,
  granted_at             timestamptz NOT NULL DEFAULT now(),
  intent_id              uuid NOT NULL,
  withdrawn_at           timestamptz NULL,
  withdrawn_by           uuid NULL,
  withdrawal_reason      text NULL CHECK (withdrawal_reason IS NULL OR char_length(withdrawal_reason) BETWEEN 1 AND 500),
  withdrawal_intent_id   uuid NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_recording_authorizations_withdrawal_check
    CHECK ((withdrawn_at IS NULL) = (withdrawn_by IS NULL)),
  CONSTRAINT lms_recording_authorizations_lesson_fk FOREIGN KEY (tenant_id, organization_id, lesson_id)
    REFERENCES public.lms_lessons (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_recording_authorizations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_recording_authorizations_scope_key UNIQUE (tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_lms_recording_authorizations_lesson
  ON public.lms_recording_authorizations (tenant_id, organization_id, lesson_id, granted_at DESC);

-- ---------------------------------------------------- quarantined recordings

CREATE TABLE IF NOT EXISTS public.lms_recordings (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL,
  lesson_id                uuid NOT NULL,
  authorization_id         uuid NOT NULL,
  state                    text NOT NULL DEFAULT 'recording'
                             CHECK (state IN ('recording', 'stopped', 'emergency_stopped', 'quarantined', 'released')),
  started_by               uuid NOT NULL,
  started_at               timestamptz NOT NULL DEFAULT now(),
  start_intent_id          uuid NOT NULL,
  last_intent_id           uuid NULL,
  stopped_by               uuid NULL,
  stopped_at               timestamptz NULL,
  emergency_stopped_by     uuid NULL,
  emergency_stopped_at     timestamptz NULL,
  emergency_stop_reason    text NULL CHECK (emergency_stop_reason IS NULL OR char_length(emergency_stop_reason) <= 500),
  emergency_stop_cause     text NULL
                             CHECK (emergency_stop_cause IS NULL OR emergency_stop_cause IN ('emergency_stop', 'consent_withdrawn', 'host_authority_lost')),
  -- Opaque storage object id only; never a raw, public or signed URL.
  storage_object_ref       text NULL
                             CHECK (storage_object_ref IS NULL OR (storage_object_ref ~ '^[A-Za-z0-9_:-]{8,128}$' AND position('//' in storage_object_ref) = 0)),
  quarantined_at           timestamptz NULL,
  publication_ref          text NULL CHECK (publication_ref IS NULL OR (char_length(publication_ref) <= 128 AND publication_ref !~ '://')),
  released_at              timestamptz NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  -- Only a quarantined recording may be released (FR-004).
  CONSTRAINT lms_recordings_release_check
    CHECK (state <> 'released' OR (quarantined_at IS NOT NULL AND released_at IS NOT NULL)),
  CONSTRAINT lms_recordings_lesson_fk FOREIGN KEY (tenant_id, organization_id, lesson_id)
    REFERENCES public.lms_lessons (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_recordings_authorization_fk FOREIGN KEY (tenant_id, organization_id, authorization_id)
    REFERENCES public.lms_recording_authorizations (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_recordings_start_intent_key UNIQUE (tenant_id, start_intent_id),
  CONSTRAINT lms_recordings_scope_key UNIQUE (tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_lms_recordings_lesson
  ON public.lms_recordings (tenant_id, organization_id, lesson_id, started_at DESC);

-- At most one active recording per lesson (FR-004); a lost race is a P2002.
CREATE UNIQUE INDEX IF NOT EXISTS uq_lms_recordings_one_active
  ON public.lms_recordings (tenant_id, organization_id, lesson_id) WHERE state = 'recording';

-- ------------------------------------------------ held provider callbacks
-- FR-003 / US-72.3: authenticated callbacks whose provider session is not yet
-- reconciled are HELD here, never applied and never dropped silently. Rows are
-- minimized like lms_participation_evidence. Nothing here marks attendance.

CREATE TABLE IF NOT EXISTS public.lms_video_callback_holds (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  provider_account_ref  text NOT NULL CHECK (char_length(provider_account_ref) <= 128 AND provider_account_ref !~ '://'),
  provider_event_id     text NOT NULL CHECK (char_length(provider_event_id) BETWEEN 1 AND 200 AND provider_event_id !~ '://'),
  provider_session_ref  text NOT NULL CHECK (char_length(provider_session_ref) BETWEEN 1 AND 128 AND provider_session_ref !~ '://'),
  claimed_lesson_id     uuid NOT NULL,
  participant_ref       text NOT NULL CHECK (char_length(participant_ref) BETWEEN 1 AND 128 AND participant_ref !~ '://'),
  event_kind            text NOT NULL CHECK (event_kind IN ('join', 'leave')),
  occurred_at           timestamptz NOT NULL,
  state                 text NOT NULL DEFAULT 'held' CHECK (state IN ('held', 'applied', 'rejected')),
  received_at           timestamptz NOT NULL DEFAULT now(),
  settled_at            timestamptz NULL,
  CONSTRAINT lms_video_callback_holds_settled_check
    CHECK ((state = 'held' AND settled_at IS NULL) OR (state <> 'held' AND settled_at IS NOT NULL)),
  CONSTRAINT lms_video_callback_holds_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  -- FR-003: one hold per provider event id per account (a replay adds nothing).
  CONSTRAINT lms_video_callback_holds_event_key UNIQUE (tenant_id, provider_account_ref, provider_event_id),
  CONSTRAINT lms_video_callback_holds_scope_key UNIQUE (tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_lms_video_callback_holds_release
  ON public.lms_video_callback_holds (tenant_id, organization_id, provider_account_ref, provider_session_ref, state, occurred_at, id);

-- Keyset read of evidence by session (GET /lms/lessons/:id/participation).
CREATE INDEX IF NOT EXISTS idx_lms_participation_evidence_session_occurred
  ON public.lms_participation_evidence (tenant_id, organization_id, session_id, occurred_at, id);

-- Callback correlation lookup.
CREATE INDEX IF NOT EXISTS idx_lms_provider_sessions_callback
  ON public.lms_provider_sessions (tenant_id, organization_id, provider_account_ref, provider_session_ref);

-- --------------------------------------------- RLS: deny direct client access

ALTER TABLE public.lms_video_provider_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_provider_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_join_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_participation_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_recording_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_recordings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_video_callback_holds ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.lms_video_provider_profiles FROM anon, authenticated;
REVOKE ALL ON TABLE public.lms_lessons FROM anon, authenticated;
REVOKE ALL ON TABLE public.lms_provider_sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.lms_join_grants FROM anon, authenticated;
REVOKE ALL ON TABLE public.lms_participation_evidence FROM anon, authenticated;
REVOKE ALL ON TABLE public.lms_recording_authorizations FROM anon, authenticated;
REVOKE ALL ON TABLE public.lms_recordings FROM anon, authenticated;
REVOKE ALL ON TABLE public.lms_video_callback_holds FROM anon, authenticated;

DROP POLICY IF EXISTS lms_video_provider_profiles_deny_direct ON public.lms_video_provider_profiles;
CREATE POLICY lms_video_provider_profiles_deny_direct ON public.lms_video_provider_profiles
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_lessons_deny_direct ON public.lms_lessons;
CREATE POLICY lms_lessons_deny_direct ON public.lms_lessons
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_provider_sessions_deny_direct ON public.lms_provider_sessions;
CREATE POLICY lms_provider_sessions_deny_direct ON public.lms_provider_sessions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_join_grants_deny_direct ON public.lms_join_grants;
CREATE POLICY lms_join_grants_deny_direct ON public.lms_join_grants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_participation_evidence_deny_direct ON public.lms_participation_evidence;
CREATE POLICY lms_participation_evidence_deny_direct ON public.lms_participation_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_recording_authorizations_deny_direct ON public.lms_recording_authorizations;
CREATE POLICY lms_recording_authorizations_deny_direct ON public.lms_recording_authorizations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_recordings_deny_direct ON public.lms_recordings;
CREATE POLICY lms_recordings_deny_direct ON public.lms_recordings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_video_callback_holds_deny_direct ON public.lms_video_callback_holds;
CREATE POLICY lms_video_callback_holds_deny_direct ON public.lms_video_callback_holds
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;

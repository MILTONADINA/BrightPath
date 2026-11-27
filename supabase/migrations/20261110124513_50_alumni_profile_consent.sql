-- BPB-ALUMNI-PROFILE-CONSENT (feature 50) - expand step.
--
-- FR-001/FR-002: graduation grants nothing. `alumni.is_contactable` stops
--   defaulting to true; existing values are NOT read as consent anywhere and
--   no grant is inferred from them (Rollout: data import).
-- FR-004: every alumni identity gets its own leaf `organization_id`
--   (backfilled from the student) and an `identity_version`.
-- FR-006/FR-008/FR-009/FR-010/FR-011/FR-012/FR-013/FR-014: new partitions.
--   Every table is tenant- and leaf-scoped, RLS-enabled and closed to direct
--   client access (the NestJS backend is the only path). Grant, visibility and
--   directory tables are append-only: a revocation is a new version.
-- Existing rows become no more discoverable: no directory state, no grant.
-- Contract (drop legacy copies) is a later migration after readers switch.
BEGIN;

-- ---------------------------------------------------------------- alumni
ALTER TABLE public.alumni ALTER COLUMN is_contactable SET DEFAULT false;
ALTER TABLE public.alumni ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.alumni ADD COLUMN IF NOT EXISTS identity_version integer NOT NULL DEFAULT 1;
ALTER TABLE public.alumni DROP CONSTRAINT IF EXISTS alumni_identity_version_positive;
ALTER TABLE public.alumni ADD CONSTRAINT alumni_identity_version_positive CHECK (identity_version >= 1);
ALTER TABLE public.alumni DROP CONSTRAINT IF EXISTS alumni_organization_id_fkey;
ALTER TABLE public.alumni ADD CONSTRAINT alumni_organization_id_fkey
  FOREIGN KEY (tenant_id, organization_id)
  REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT;
-- Same-scope target for every child partition: (tenant, leaf, alumnus).
ALTER TABLE public.alumni DROP CONSTRAINT IF EXISTS alumni_tenant_org_id_key;
ALTER TABLE public.alumni ADD CONSTRAINT alumni_tenant_org_id_key
  UNIQUE (tenant_id, organization_id, id);

UPDATE public.alumni a
   SET organization_id = s.organization_id
  FROM public.students s
 WHERE s.id = a.student_id
   AND s.tenant_id = a.tenant_id
   AND a.organization_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_alumni_tenant_organization
  ON public.alumni (tenant_id, organization_id);

-- Append-only guard shared by the grant and lifecycle tables.
CREATE OR REPLACE FUNCTION public.bp_alumni_consent_no_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'alumni consent records are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

-- ------------------------------------------------------ alumni_award_links
CREATE TABLE IF NOT EXISTS public.alumni_award_links (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id         uuid NOT NULL,
  alumni_id               uuid NOT NULL,
  award_ref               varchar(255) NOT NULL CHECK (btrim(award_ref) <> ''),
  award_version           integer NOT NULL CHECK (award_version >= 1),
  programme_enrolment_ref varchar(255),
  actor_id                uuid,
  intent_id               varchar(128) NOT NULL,
  created_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_award_links_org_scope_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT alumni_award_links_alumni_scope_fkey FOREIGN KEY (tenant_id, organization_id, alumni_id)
    REFERENCES public.alumni (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_alumni_award_links_award UNIQUE (alumni_id, award_ref, award_version),
  CONSTRAINT uq_alumni_award_links_intent UNIQUE (tenant_id, organization_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_alumni_award_links_alumni
  ON public.alumni_award_links (tenant_id, alumni_id);
ALTER TABLE public.alumni_award_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_award_links_deny_direct ON public.alumni_award_links;
CREATE POLICY alumni_award_links_deny_direct ON public.alumni_award_links
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS alumni_award_links_no_update ON public.alumni_award_links;
CREATE TRIGGER alumni_award_links_no_update
  BEFORE UPDATE ON public.alumni_award_links
  FOR EACH ROW EXECUTE FUNCTION public.bp_alumni_consent_no_update();

-- ------------------------------------------------- alumni_directory_states
CREATE TABLE IF NOT EXISTS public.alumni_directory_states (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  alumni_id       uuid NOT NULL,
  version         integer NOT NULL CHECK (version >= 1),
  state           varchar(16) NOT NULL
    CHECK (state IN ('ELIGIBLE', 'PUBLISHED', 'SUSPENDED', 'WITHDRAWN', 'CORRECTED')),
  grant_version   integer,
  actor_kind      varchar(16) NOT NULL CHECK (actor_kind IN ('SUBJECT', 'STAFF')),
  actor_id        uuid,
  authority       varchar(64) NOT NULL CHECK (btrim(authority) <> ''),
  effective_at    timestamptz NOT NULL,
  intent_id       varchar(128) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_directory_states_published_grant
    CHECK (state <> 'PUBLISHED' OR grant_version IS NOT NULL),
  CONSTRAINT alumni_directory_states_org_scope_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT alumni_directory_states_alumni_scope_fkey FOREIGN KEY (tenant_id, organization_id, alumni_id)
    REFERENCES public.alumni (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_alumni_directory_states_version UNIQUE (alumni_id, version),
  CONSTRAINT uq_alumni_directory_states_intent UNIQUE (tenant_id, organization_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_alumni_directory_states_alumni
  ON public.alumni_directory_states (tenant_id, alumni_id);
ALTER TABLE public.alumni_directory_states ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_directory_states_deny_direct ON public.alumni_directory_states;
CREATE POLICY alumni_directory_states_deny_direct ON public.alumni_directory_states
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS alumni_directory_states_no_update ON public.alumni_directory_states;
CREATE TRIGGER alumni_directory_states_no_update
  BEFORE UPDATE ON public.alumni_directory_states
  FOR EACH ROW EXECUTE FUNCTION public.bp_alumni_consent_no_update();

-- ------------------------------------------ alumni_field_visibility_grants
CREATE TABLE IF NOT EXISTS public.alumni_field_visibility_grants (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  alumni_id       uuid NOT NULL,
  field           varchar(32) NOT NULL CHECK (field IN (
    'OCCUPATION', 'EMPLOYER', 'INDUSTRY', 'CITY', 'COUNTRY',
    'CONTACT', 'EXTERNAL_LINK', 'BIOGRAPHY', 'ACHIEVEMENTS')),
  audience        varchar(32) NOT NULL CHECK (audience IN ('SAME_SCHOOL_ALUMNI', 'STAFF')),
  purpose         varchar(16) NOT NULL CHECK (purpose IN (
    'DIRECTORY', 'MENTORSHIP', 'RECRUITMENT', 'RESEARCH', 'FUNDRAISING')),
  window_start    timestamptz NOT NULL,
  window_end      timestamptz NOT NULL,
  receipt_id      uuid NOT NULL DEFAULT gen_random_uuid(),
  version         integer NOT NULL CHECK (version >= 1),
  revoked_at      timestamptz,
  actor_id        uuid,
  intent_id       varchar(128) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_field_visibility_grants_window CHECK (window_end > window_start),
  CONSTRAINT alumni_field_visibility_grants_no_directory_contact
    CHECK (NOT (field = 'CONTACT' AND purpose = 'DIRECTORY')),
  CONSTRAINT alumni_field_visibility_grants_org_scope_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT alumni_field_visibility_grants_alumni_scope_fkey FOREIGN KEY (tenant_id, organization_id, alumni_id)
    REFERENCES public.alumni (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_alumni_field_grants_version UNIQUE (alumni_id, field, purpose, audience, version),
  CONSTRAINT uq_alumni_field_grants_intent UNIQUE (tenant_id, organization_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_alumni_field_grants_alumni_field
  ON public.alumni_field_visibility_grants (tenant_id, alumni_id, field);
ALTER TABLE public.alumni_field_visibility_grants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_field_visibility_grants_deny_direct ON public.alumni_field_visibility_grants;
CREATE POLICY alumni_field_visibility_grants_deny_direct ON public.alumni_field_visibility_grants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS alumni_field_visibility_grants_no_update ON public.alumni_field_visibility_grants;
CREATE TRIGGER alumni_field_visibility_grants_no_update
  BEFORE UPDATE ON public.alumni_field_visibility_grants
  FOR EACH ROW EXECUTE FUNCTION public.bp_alumni_consent_no_update();

-- -------------------------------------------------- alumni_purpose_grants
CREATE TABLE IF NOT EXISTS public.alumni_purpose_grants (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  alumni_id       uuid NOT NULL,
  purpose         varchar(16) NOT NULL CHECK (purpose IN (
    'DIRECTORY', 'MENTORSHIP', 'RECRUITMENT', 'RESEARCH', 'FUNDRAISING')),
  audience        varchar(32) NOT NULL CHECK (audience IN ('SAME_SCHOOL_ALUMNI', 'STAFF')),
  window_start    timestamptz NOT NULL,
  window_end      timestamptz NOT NULL,
  receipt_id      uuid NOT NULL DEFAULT gen_random_uuid(),
  version         integer NOT NULL CHECK (version >= 1),
  revoked_at      timestamptz,
  actor_id        uuid,
  intent_id       varchar(128) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_purpose_grants_window CHECK (window_end > window_start),
  CONSTRAINT alumni_purpose_grants_org_scope_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT alumni_purpose_grants_alumni_scope_fkey FOREIGN KEY (tenant_id, organization_id, alumni_id)
    REFERENCES public.alumni (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_alumni_purpose_grants_version UNIQUE (alumni_id, purpose, version),
  CONSTRAINT uq_alumni_purpose_grants_intent UNIQUE (tenant_id, organization_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_alumni_purpose_grants_purpose
  ON public.alumni_purpose_grants (tenant_id, purpose);
CREATE INDEX IF NOT EXISTS idx_alumni_purpose_grants_alumni
  ON public.alumni_purpose_grants (tenant_id, alumni_id);
ALTER TABLE public.alumni_purpose_grants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_purpose_grants_deny_direct ON public.alumni_purpose_grants;
CREATE POLICY alumni_purpose_grants_deny_direct ON public.alumni_purpose_grants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS alumni_purpose_grants_no_update ON public.alumni_purpose_grants;
CREATE TRIGGER alumni_purpose_grants_no_update
  BEFORE UPDATE ON public.alumni_purpose_grants
  FOR EACH ROW EXECUTE FUNCTION public.bp_alumni_consent_no_update();

-- -------------------------------------------------- alumni_contact_points
CREATE TABLE IF NOT EXISTS public.alumni_contact_points (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  alumni_id              uuid NOT NULL,
  kind                   varchar(8) NOT NULL CHECK (kind IN ('EMAIL', 'PHONE')),
  value_ciphertext       text NOT NULL CHECK (btrim(value_ciphertext) <> ''),
  value_lookup_hash      varchar(64) NOT NULL CHECK (char_length(value_lookup_hash) = 64),
  encryption_key_version integer NOT NULL DEFAULT 1 CHECK (encryption_key_version >= 1),
  verified_at            timestamptz,
  purpose                varchar(16) NOT NULL CHECK (purpose IN (
    'DIRECTORY', 'MENTORSHIP', 'RECRUITMENT', 'RESEARCH', 'FUNDRAISING')),
  version                integer NOT NULL CHECK (version >= 1),
  superseded_at          timestamptz,
  actor_id               uuid,
  intent_id              varchar(128) NOT NULL,
  effective_at           timestamptz NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_contact_points_org_scope_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT alumni_contact_points_alumni_scope_fkey FOREIGN KEY (tenant_id, organization_id, alumni_id)
    REFERENCES public.alumni (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_alumni_contact_points_version UNIQUE (alumni_id, kind, version),
  CONSTRAINT uq_alumni_contact_points_intent UNIQUE (tenant_id, organization_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_alumni_contact_points_lookup
  ON public.alumni_contact_points (tenant_id, value_lookup_hash);
CREATE UNIQUE INDEX IF NOT EXISTS uq_alumni_contact_points_current
  ON public.alumni_contact_points (alumni_id, kind) WHERE superseded_at IS NULL;
ALTER TABLE public.alumni_contact_points ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_contact_points_deny_direct ON public.alumni_contact_points;
CREATE POLICY alumni_contact_points_deny_direct ON public.alumni_contact_points
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ----------------------------------------------- alumni_external_profiles
CREATE TABLE IF NOT EXISTS public.alumni_external_profiles (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  alumni_id           uuid NOT NULL,
  destination_class   varchar(32) NOT NULL CHECK (destination_class IN ('LINKEDIN')),
  url                 varchar(2048) NOT NULL CHECK (url LIKE 'https://%'),
  validated_at        timestamptz NOT NULL,
  visibility_grant_id uuid,
  version             integer NOT NULL CHECK (version >= 1),
  superseded_at       timestamptz,
  actor_id            uuid,
  intent_id           varchar(128) NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_external_profiles_org_scope_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT alumni_external_profiles_alumni_scope_fkey FOREIGN KEY (tenant_id, organization_id, alumni_id)
    REFERENCES public.alumni (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_alumni_external_profiles_version UNIQUE (alumni_id, destination_class, version),
  CONSTRAINT uq_alumni_external_profiles_intent UNIQUE (tenant_id, organization_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_alumni_external_profiles_alumni
  ON public.alumni_external_profiles (tenant_id, alumni_id);
ALTER TABLE public.alumni_external_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_external_profiles_deny_direct ON public.alumni_external_profiles;
CREATE POLICY alumni_external_profiles_deny_direct ON public.alumni_external_profiles
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ------------------------------------------------------- alumni_free_text
-- O-50-2 (decided): biography 1,000 characters; achievements 20 x 200.
CREATE TABLE IF NOT EXISTS public.alumni_free_text (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  alumni_id          uuid NOT NULL,
  field              varchar(16) NOT NULL CHECK (field IN ('BIO', 'ACHIEVEMENTS')),
  position           integer NOT NULL DEFAULT 0 CHECK (position >= 0 AND position < 20),
  body               text NOT NULL,
  verification_label varchar(16) NOT NULL DEFAULT 'UNVERIFIED'
    CHECK (verification_label IN ('UNVERIFIED', 'VERIFIED')),
  provenance         varchar(24) NOT NULL
    CHECK (provenance IN ('SUBJECT_SUBMITTED', 'STAFF_CORRECTION')),
  corrects_version   integer,
  version            integer NOT NULL CHECK (version >= 1),
  superseded_at      timestamptz,
  actor_id           uuid,
  intent_id          varchar(128) NOT NULL,
  effective_at       timestamptz NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_free_text_body_bound CHECK (
    (field = 'BIO' AND position = 0 AND char_length(body) <= 1000)
    OR (field = 'ACHIEVEMENTS' AND char_length(body) BETWEEN 1 AND 200)
  ),
  CONSTRAINT alumni_free_text_org_scope_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT alumni_free_text_alumni_scope_fkey FOREIGN KEY (tenant_id, organization_id, alumni_id)
    REFERENCES public.alumni (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_alumni_free_text_version UNIQUE (alumni_id, field, version, position),
  CONSTRAINT uq_alumni_free_text_intent UNIQUE (tenant_id, organization_id, intent_id, position)
);
CREATE INDEX IF NOT EXISTS idx_alumni_free_text_alumni_field
  ON public.alumni_free_text (tenant_id, alumni_id, field);
ALTER TABLE public.alumni_free_text ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_free_text_deny_direct ON public.alumni_free_text;
CREATE POLICY alumni_free_text_deny_direct ON public.alumni_free_text
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ------------------------------------------ alumni_grant_withdrawal_events
-- FR-015: one durable event per grant revocation, written in the SAME
-- transaction as the revocation version. Dependent projections of features
-- 45 to 48 (lookup, count, export, cache, queued communication) consume it;
-- they still re-check the grant at evaluation time because expiry is a
-- property of the window, not a write. Values are never stored here.
CREATE TABLE IF NOT EXISTS public.alumni_grant_withdrawal_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  alumni_id       uuid NOT NULL,
  grant_table     varchar(24) NOT NULL CHECK (grant_table IN ('PURPOSE', 'FIELD_VISIBILITY')),
  grant_id        uuid NOT NULL,
  grant_version   integer NOT NULL CHECK (grant_version >= 1),
  purpose         varchar(16) CHECK (purpose IS NULL OR purpose IN (
    'DIRECTORY', 'MENTORSHIP', 'RECRUITMENT', 'RESEARCH', 'FUNDRAISING')),
  field           varchar(32),
  audience        varchar(32) NOT NULL CHECK (audience IN ('SAME_SCHOOL_ALUMNI', 'STAFF')),
  cause           varchar(24) NOT NULL CHECK (cause IN ('REVOKED', 'DIRECTORY_WITHDRAWN')),
  actor_kind      varchar(16) NOT NULL CHECK (actor_kind IN ('SUBJECT', 'STAFF')),
  withdrawn_at    timestamptz NOT NULL,
  intent_id       varchar(128) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_grant_withdrawal_events_partition CHECK (
    (grant_table = 'PURPOSE' AND purpose IS NOT NULL AND field IS NULL)
    OR (grant_table = 'FIELD_VISIBILITY' AND purpose IS NOT NULL AND field IS NOT NULL)),
  CONSTRAINT alumni_grant_withdrawal_events_org_scope_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT alumni_grant_withdrawal_events_alumni_scope_fkey FOREIGN KEY (tenant_id, organization_id, alumni_id)
    REFERENCES public.alumni (tenant_id, organization_id, id) ON DELETE CASCADE,
  -- One event per revocation version; the intent is kept for tracing only
  -- (a purpose and a field revocation may legitimately share one intent).
  CONSTRAINT uq_alumni_grant_withdrawal_events_grant UNIQUE (grant_id)
);
CREATE INDEX IF NOT EXISTS idx_alumni_grant_withdrawal_events_feed
  ON public.alumni_grant_withdrawal_events (tenant_id, organization_id, withdrawn_at, id);
CREATE INDEX IF NOT EXISTS idx_alumni_grant_withdrawal_events_alumni
  ON public.alumni_grant_withdrawal_events (tenant_id, alumni_id);
ALTER TABLE public.alumni_grant_withdrawal_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alumni_grant_withdrawal_events_deny_direct ON public.alumni_grant_withdrawal_events;
CREATE POLICY alumni_grant_withdrawal_events_deny_direct ON public.alumni_grant_withdrawal_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS alumni_grant_withdrawal_events_no_update ON public.alumni_grant_withdrawal_events;
CREATE TRIGGER alumni_grant_withdrawal_events_no_update
  BEFORE UPDATE ON public.alumni_grant_withdrawal_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_alumni_consent_no_update();

COMMIT;

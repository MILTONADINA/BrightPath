-- Feature 15 (durable process): single migration for this round.
-- Sections are applied in dependency order inside one transaction.

BEGIN;

-- ====================================================================
-- Section: g3-files-intake
-- ====================================================================
-- BrightPath feature 15 (durable process), group files-intake.
-- Spec: features/feature-15-durable-process.md FR-007, FR-009, FR-011, FR-012,
-- Data Model rows file_objects / file_reservations.
--
-- Ships DORMANT (expand step 1 of the migration order): OWNER-FILE-001 keeps
-- every file operation absent from release 1, and the backend admission check
-- refuses before any read. Additive only; no existing table or grant changes.
--
-- * file_objects       one stored object and its lifecycle state. The state
--                      CHECK and the transition trigger mirror
--                      backend/src/files/lifecycle/file-object-state.ts.
-- * file_reservations  the opaque, non-authorizing reservation reference and
--                      acknowledged offset. NO capability (URL/token) column
--                      exists: capabilities are never stored (FR-007).
-- * file_scan_evidence one row per scanner result (FR-012) so duplicate and
--                      conflicting evidence are detectable.
CREATE TABLE IF NOT EXISTS public.file_objects (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  state            text NOT NULL DEFAULT 'RESERVED' CHECK (state IN (
    'RESERVED', 'QUARANTINED', 'USABLE', 'REJECTED', 'EXPIRED', 'PURGED'
  )),
  server_path      text NOT NULL CHECK (
    char_length(server_path) BETWEEN 1 AND 512
    AND server_path !~ '(^/|\.\.|://|\\)'
  ),
  purpose          text NOT NULL CHECK (purpose ~ '^[a-z][a-z0-9_]{0,63}$'),
  bytes            bigint NOT NULL CHECK (bytes > 0),
  checksum         text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
  content_type     text NOT NULL CHECK (char_length(content_type) BETWEEN 3 AND 127),
  policy_version   text NULL CHECK (policy_version IS NULL OR char_length(policy_version) <= 64),
  legal_hold       boolean NOT NULL DEFAULT false,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT file_objects_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  -- USABLE only ever follows a scan conclusion under a named policy version.
  CONSTRAINT file_objects_usable_requires_policy
    CHECK (state <> 'USABLE' OR policy_version IS NOT NULL),
  CONSTRAINT file_objects_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT file_objects_server_path_key UNIQUE (server_path)
);

CREATE INDEX IF NOT EXISTS idx_file_objects_tenant_state
  ON public.file_objects (tenant_id, state);

CREATE TABLE IF NOT EXISTS public.file_reservations (
  ref                  text PRIMARY KEY CHECK (ref ~ '^[A-Za-z0-9_-]{43}$'),
  object_id            uuid NOT NULL,
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  caller               uuid NOT NULL,
  expires_at           timestamptz NOT NULL,
  acknowledged_offset  bigint NOT NULL DEFAULT 0 CHECK (acknowledged_offset >= 0),
  intent_id            uuid NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT file_reservations_object_fk FOREIGN KEY (object_id, tenant_id, organization_id)
    REFERENCES public.file_objects (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT file_reservations_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT file_reservations_intent_key UNIQUE (tenant_id, caller, intent_id),
  CONSTRAINT file_reservations_expiry_after_create CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_file_reservations_tenant_expiry
  ON public.file_reservations (tenant_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_file_reservations_object
  ON public.file_reservations (object_id);

CREATE TABLE IF NOT EXISTS public.file_scan_evidence (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id        uuid NOT NULL,
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  policy_version   text NOT NULL CHECK (char_length(policy_version) BETWEEN 1 AND 64),
  outcome          text NOT NULL CHECK (outcome IN (
    'CLEAN', 'MALICIOUS', 'UNSUPPORTED', 'TIMEOUT', 'OUTAGE', 'ERROR'
  )),
  evidence_ref     text NOT NULL CHECK (char_length(evidence_ref) BETWEEN 1 AND 200),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT file_scan_evidence_object_fk FOREIGN KEY (object_id, tenant_id, organization_id)
    REFERENCES public.file_objects (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT file_scan_evidence_ref_key UNIQUE (object_id, evidence_ref)
);

CREATE INDEX IF NOT EXISTS idx_file_scan_evidence_object_policy
  ON public.file_scan_evidence (object_id, policy_version, created_at);

-- Allowed edges only; identity, path and byte contract are immutable.
CREATE OR REPLACE FUNCTION public.file_objects_transition_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.server_path IS DISTINCT FROM OLD.server_path
     OR NEW.purpose IS DISTINCT FROM OLD.purpose
     OR NEW.bytes IS DISTINCT FROM OLD.bytes
     OR NEW.checksum IS DISTINCT FROM OLD.checksum
     OR NEW.content_type IS DISTINCT FROM OLD.content_type
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'file object identity and byte contract are immutable'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.state IS DISTINCT FROM OLD.state AND NOT (
       (OLD.state = 'RESERVED'    AND NEW.state IN ('QUARANTINED', 'EXPIRED', 'REJECTED'))
    OR (OLD.state = 'QUARANTINED' AND NEW.state IN ('USABLE', 'REJECTED', 'EXPIRED'))
    OR (OLD.state = 'USABLE'      AND NEW.state = 'PURGED')
    OR (OLD.state = 'REJECTED'    AND NEW.state = 'PURGED')
    OR (OLD.state = 'EXPIRED'     AND NEW.state = 'PURGED')
  ) THEN
    RAISE EXCEPTION 'file object transition % -> % is not allowed', OLD.state, NEW.state
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.state = 'PURGED' AND OLD.state IS DISTINCT FROM 'PURGED' AND NEW.legal_hold THEN
    RAISE EXCEPTION 'a legally held file object cannot be purged'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS file_objects_transition_guard ON public.file_objects;
CREATE TRIGGER file_objects_transition_guard
  BEFORE UPDATE ON public.file_objects
  FOR EACH ROW EXECUTE FUNCTION public.file_objects_transition_guard();

-- New objects always start RESERVED (no RESERVED -> USABLE shortcut at insert).
CREATE OR REPLACE FUNCTION public.file_objects_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.state IS DISTINCT FROM 'RESERVED' THEN
    RAISE EXCEPTION 'file objects are created RESERVED'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS file_objects_insert_guard ON public.file_objects;
CREATE TRIGGER file_objects_insert_guard
  BEFORE INSERT ON public.file_objects
  FOR EACH ROW EXECUTE FUNCTION public.file_objects_insert_guard();

-- Scanner evidence is append-only.
CREATE OR REPLACE FUNCTION public.file_scan_evidence_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'file scan evidence is append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS file_scan_evidence_append_only ON public.file_scan_evidence;
CREATE TRIGGER file_scan_evidence_append_only
  BEFORE UPDATE ON public.file_scan_evidence
  FOR EACH ROW EXECUTE FUNCTION public.file_scan_evidence_append_only();

-- RLS: static, per table. No client role reads or writes these tables; the
-- NestJS backend (service_role) is the only path (CLAUDE.md rules 3 and 8).
ALTER TABLE public.file_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_scan_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS file_objects_deny_direct ON public.file_objects;
CREATE POLICY file_objects_deny_direct ON public.file_objects
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS file_reservations_deny_direct ON public.file_reservations;
CREATE POLICY file_reservations_deny_direct ON public.file_reservations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS file_scan_evidence_deny_direct ON public.file_scan_evidence;
CREATE POLICY file_scan_evidence_deny_direct ON public.file_scan_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.file_objects FROM anon, authenticated;
REVOKE ALL ON public.file_reservations FROM anon, authenticated;
REVOKE ALL ON public.file_scan_evidence FROM anon, authenticated;
REVOKE ALL ON public.file_objects FROM service_role;
REVOKE ALL ON public.file_reservations FROM service_role;
REVOKE ALL ON public.file_scan_evidence FROM service_role;
GRANT SELECT, INSERT, UPDATE ON public.file_objects TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.file_reservations TO service_role;
GRANT SELECT, INSERT ON public.file_scan_evidence TO service_role;

-- ====================================================================
-- Section: g2-release-comms
-- ====================================================================
-- Feature 15 (durable process), group g2-release-comms.
--   FR-015 / US-15.6  BP-RELEASE-ACTIVATION-001: release_activations + release_receipts
--   FR-001 / US-15.5  BP-ANNOUNCEMENT-001:       announcement_versions
--   FR-013            BP-MESSAGE-EDIT-001:       message_versions
--   FR-014            BP-MESSAGE-RETRACT-001:    message_versions (RETRACTION) + evidence_holds
--
-- Catalogue class of release_activations / release_receipts: CONTROL-PLANE (closed
-- class). They carry no tenant_id because a release profile activation is
-- platform-wide; scope is the server-validated profile_id, only the backend
-- (service_role) writes them, only the release-authority capability with signed
-- identities (LB-10) may transition them, and anon/authenticated are denied below.
-- Every other table here is tenant-scoped with tenant_id and the ADR-006 leaf
-- organization_id (evidence_holds.organization_id NULL = tenant-wide hold, which can
-- only preserve more evidence and never grants access).
-- ---------------------------------------------------------------------------
-- Shared static guard functions
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bp_f15_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'f15.append_only:%', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;

-- The exact FR-015 edge table. Keep identical to
-- backend/src/release-activation/release-activation-states.ts.
CREATE OR REPLACE FUNCTION public.bp_release_activation_allowed_edge(from_state text, to_state text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE from_state
    WHEN 'DISABLED'  THEN to_state IN ('STAGED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')
    WHEN 'STAGED'    THEN to_state IN ('DISABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED', 'ENABLED')
    WHEN 'ENABLED'   THEN to_state IN ('SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')
    WHEN 'SUSPENDED' THEN to_state IN ('ENABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')
    ELSE false
  END;
$$;

-- ---------------------------------------------------------------------------
-- release_receipts (control plane, append-only)
-- ---------------------------------------------------------------------------
--   release_receipts  CONTROL_PLANE  owner: release authority (feature 15); declared by scripts/migration-review-declarations.json
CREATE TABLE IF NOT EXISTS public.release_receipts (
  receipt_id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id         text NOT NULL CHECK (profile_id ~ '^[A-Z][A-Z0-9_]{2,63}$'),
  manifest_digest    text NOT NULL CHECK (manifest_digest ~ '^sha256:[0-9a-f]{64}$'),
  manifest_sequence  bigint CHECK (manifest_sequence IS NULL OR manifest_sequence >= 0),
  from_state         text NOT NULL CHECK (from_state IN
                       ('DISABLED', 'STAGED', 'ENABLED', 'SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')),
  to_state           text NOT NULL CHECK (to_state IN
                       ('DISABLED', 'STAGED', 'ENABLED', 'SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')),
  outcome            text NOT NULL CHECK (outcome IN ('COMMITTED', 'REJECTED')),
  failure_code       text CHECK (failure_code IS NULL OR char_length(failure_code) <= 100),
  signers            text[] NOT NULL DEFAULT '{}',
  receipt_ref        text NOT NULL CHECK (char_length(receipt_ref) BETWEEN 1 AND 512),
  intent_id          uuid NOT NULL,
  actor_id           uuid NOT NULL,
  committed_at       timestamptz NOT NULL DEFAULT now(),
  -- A committed receipt is a real allowed edge with signers; a rejection names its failure.
  CONSTRAINT release_receipts_outcome_shape CHECK (
    (outcome = 'COMMITTED'
       AND failure_code IS NULL
       AND manifest_sequence IS NOT NULL
       AND cardinality(signers) > 0
       AND public.bp_release_activation_allowed_edge(from_state, to_state))
    OR (outcome = 'REJECTED' AND failure_code IS NOT NULL)
  )
);

-- One committed transition per intent: a lost-response retry replays, never reapplies.
CREATE UNIQUE INDEX IF NOT EXISTS release_receipts_committed_intent_key
  ON public.release_receipts (profile_id, intent_id) WHERE outcome = 'COMMITTED';
CREATE INDEX IF NOT EXISTS release_receipts_profile_committed_idx
  ON public.release_receipts (profile_id, committed_at DESC);

ALTER TABLE public.release_receipts ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS release_receipts_append_only ON public.release_receipts;
CREATE TRIGGER release_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.release_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_f15_append_only_guard();

DROP TRIGGER IF EXISTS release_receipts_no_truncate ON public.release_receipts;
CREATE TRIGGER release_receipts_no_truncate
  BEFORE TRUNCATE ON public.release_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_f15_append_only_guard();

DROP POLICY IF EXISTS release_receipts_deny_direct ON public.release_receipts;
CREATE POLICY release_receipts_deny_direct ON public.release_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.release_receipts FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- release_activations (control plane; one row per profile x manifest version)
-- ---------------------------------------------------------------------------
--   release_activations  CONTROL_PLANE  owner: release authority (feature 15); declared by scripts/migration-review-declarations.json
CREATE TABLE IF NOT EXISTS public.release_activations (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id         text NOT NULL CHECK (profile_id ~ '^[A-Z][A-Z0-9_]{2,63}$'),
  manifest_digest    text NOT NULL CHECK (manifest_digest ~ '^sha256:[0-9a-f]{64}$'),
  manifest_sequence  bigint NOT NULL CHECK (manifest_sequence >= 0),
  -- NOT_LISTED is deliberately not a state.
  state              text NOT NULL CHECK (state IN
                       ('DISABLED', 'STAGED', 'ENABLED', 'SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')),
  receipt_id         uuid NOT NULL REFERENCES public.release_receipts (receipt_id) ON DELETE RESTRICT,
  row_version        integer NOT NULL DEFAULT 1 CHECK (row_version >= 1),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_activations_profile_manifest_key UNIQUE (profile_id, manifest_digest)
);

-- At most one serving (ENABLED or SUSPENDED) manifest version per profile.
CREATE UNIQUE INDEX IF NOT EXISTS release_activations_one_serving_key
  ON public.release_activations (profile_id) WHERE state IN ('ENABLED', 'SUSPENDED');
CREATE INDEX IF NOT EXISTS release_activations_profile_sequence_idx
  ON public.release_activations (profile_id, manifest_sequence DESC);

-- Allowed edges, immutable identity, and a matching committed receipt for every
-- insert/update: the receipt must commit in the same transaction as the move.
CREATE OR REPLACE FUNCTION public.bp_release_activation_edge_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  r public.release_receipts%ROWTYPE;
  prior_state text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'release_activation.no_delete' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'INSERT' THEN
    prior_state := 'DISABLED';
    IF NEW.row_version <> 1 THEN
      RAISE EXCEPTION 'release_activation.bad_row_version' USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    prior_state := OLD.state;
    IF NEW.profile_id <> OLD.profile_id
       OR NEW.manifest_digest <> OLD.manifest_digest
       OR NEW.manifest_sequence <> OLD.manifest_sequence
       OR NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'release_activation.identity_immutable' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.row_version <> OLD.row_version + 1 OR NEW.receipt_id = OLD.receipt_id THEN
      RAISE EXCEPTION 'release_activation.receipt_required' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF NOT public.bp_release_activation_allowed_edge(prior_state, NEW.state) THEN
    RAISE EXCEPTION 'release_activation.forbidden_edge:%->%', prior_state, NEW.state
      USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO r FROM public.release_receipts WHERE receipt_id = NEW.receipt_id;
  IF NOT FOUND
     OR r.outcome <> 'COMMITTED'
     OR r.profile_id <> NEW.profile_id
     OR r.manifest_digest <> NEW.manifest_digest
     OR r.from_state <> prior_state
     OR r.to_state <> NEW.state THEN
    RAISE EXCEPTION 'release_activation.receipt_mismatch' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE public.release_activations ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS release_activations_edge_guard ON public.release_activations;
CREATE TRIGGER release_activations_edge_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.release_activations
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_activation_edge_guard();

DROP TRIGGER IF EXISTS release_activations_no_truncate ON public.release_activations;
CREATE TRIGGER release_activations_no_truncate
  BEFORE TRUNCATE ON public.release_activations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_f15_append_only_guard();

DROP POLICY IF EXISTS release_activations_deny_direct ON public.release_activations;
CREATE POLICY release_activations_deny_direct ON public.release_activations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.release_activations FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- announcement_versions (tenant + school scoped, append-only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.announcement_versions (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL REFERENCES public.organizations (id) ON DELETE RESTRICT,
  announcement_id           uuid NOT NULL REFERENCES public.announcements (id) ON DELETE RESTRICT,
  version_no                integer NOT NULL CHECK (version_no >= 1),
  kind                      text NOT NULL CHECK (kind IN ('PUBLISH', 'CORRECTION', 'WITHDRAWAL', 'REPUBLISH')),
  title                     text NOT NULL CHECK (btrim(title) <> '' AND char_length(title) <= 500),
  content                   text NOT NULL CHECK (btrim(content) <> '' AND char_length(content) <= 20000),
  content_digest            text NOT NULL CHECK (content_digest ~ '^sha256:[0-9a-f]{64}$'),
  audience_ref              text NOT NULL CHECK (audience_ref IN ('all', 'students', 'parents', 'teachers', 'staff', 'class')),
  target_class_id           uuid,
  effective_at              timestamptz NOT NULL,
  expires_at                timestamptz,
  -- Server estimate (NULL = not estimated), never a caller/CSV count.
  audience_estimate         integer CHECK (audience_estimate IS NULL OR audience_estimate >= 0),
  audience_committed        integer NOT NULL DEFAULT 0 CHECK (audience_committed >= 0),
  audience_excluded         integer NOT NULL DEFAULT 0 CHECK (audience_excluded >= 0),
  materialization_complete  boolean NOT NULL DEFAULT false,
  author_id                 uuid NOT NULL,
  intent_id                 uuid NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT announcement_versions_publish_first CHECK ((version_no = 1) = (kind = 'PUBLISH')),
  CONSTRAINT announcement_versions_window CHECK (expires_at IS NULL OR expires_at > effective_at),
  CONSTRAINT announcement_versions_class_audience CHECK ((audience_ref = 'class') = (target_class_id IS NOT NULL)),
  CONSTRAINT announcement_versions_class_fk FOREIGN KEY (tenant_id, organization_id, target_class_id)
    REFERENCES public.classes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT announcement_versions_version_key UNIQUE (announcement_id, version_no),
  CONSTRAINT announcement_versions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS announcement_versions_scope_idx
  ON public.announcement_versions (tenant_id, organization_id, announcement_id, version_no DESC);

ALTER TABLE public.announcement_versions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS announcement_versions_append_only ON public.announcement_versions;
CREATE TRIGGER announcement_versions_append_only
  BEFORE UPDATE OR DELETE ON public.announcement_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_f15_append_only_guard();

DROP TRIGGER IF EXISTS announcement_versions_no_truncate ON public.announcement_versions;
CREATE TRIGGER announcement_versions_no_truncate
  BEFORE TRUNCATE ON public.announcement_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_f15_append_only_guard();

DROP POLICY IF EXISTS announcement_versions_deny_direct ON public.announcement_versions;
CREATE POLICY announcement_versions_deny_direct ON public.announcement_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.announcement_versions FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- message_versions (tenant + school scoped, append-only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.message_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations (id) ON DELETE RESTRICT,
  message_id         uuid NOT NULL REFERENCES public.conversation_messages (id) ON DELETE RESTRICT,
  conversation_id    uuid NOT NULL,
  version_no         integer NOT NULL CHECK (version_no >= 1),
  kind               text NOT NULL CHECK (kind IN ('ORIGINAL', 'EDIT', 'RETRACTION')),
  content            text CHECK (content IS NULL OR char_length(content) <= 10000),
  content_digest     text NOT NULL CHECK (content_digest ~ '^sha256:[0-9a-f]{64}$'),
  attachments        jsonb NOT NULL DEFAULT '[]'::jsonb,
  audience_user_ids  uuid[] NOT NULL,
  editor_id          uuid NOT NULL,
  intent_id          uuid,
  evidence_held      boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_versions_original_first CHECK ((version_no = 1) = (kind = 'ORIGINAL')),
  CONSTRAINT message_versions_retraction_has_no_body CHECK ((kind = 'RETRACTION') = (content IS NULL)),
  CONSTRAINT message_versions_version_key UNIQUE (message_id, version_no),
  CONSTRAINT message_versions_intent_key UNIQUE (tenant_id, message_id, intent_id)
);

-- One retraction per message: a concurrent duplicate loses here.
CREATE UNIQUE INDEX IF NOT EXISTS message_versions_one_retraction_key
  ON public.message_versions (message_id) WHERE kind = 'RETRACTION';
CREATE INDEX IF NOT EXISTS message_versions_scope_idx
  ON public.message_versions (tenant_id, organization_id, message_id, version_no DESC);

ALTER TABLE public.message_versions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS message_versions_append_only ON public.message_versions;
CREATE TRIGGER message_versions_append_only
  BEFORE UPDATE OR DELETE ON public.message_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_f15_append_only_guard();

DROP TRIGGER IF EXISTS message_versions_no_truncate ON public.message_versions;
CREATE TRIGGER message_versions_no_truncate
  BEFORE TRUNCATE ON public.message_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_f15_append_only_guard();

DROP POLICY IF EXISTS message_versions_deny_direct ON public.message_versions;
CREATE POLICY message_versions_deny_direct ON public.message_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.message_versions FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- evidence_holds (tenant scoped; read by g2 message retraction and g4 file cleanup)
-- Columns are fixed by the cross-group contract:
--   id, tenant_id, organization_id NULL, target_type, target_id, purpose,
--   legal_hold, expires_at NULL, created_at
-- target_type values in use: 'file_object' (g4), 'conversation_message', 'conversation'.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.evidence_holds (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id  uuid REFERENCES public.organizations (id) ON DELETE RESTRICT,
  target_type      text NOT NULL CHECK (target_type ~ '^[a-z][a-z_]{1,63}$'),
  target_id        uuid NOT NULL,
  purpose          text NOT NULL CHECK (btrim(purpose) <> '' AND char_length(purpose) <= 200),
  legal_hold       boolean NOT NULL DEFAULT false,
  expires_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS evidence_holds_target_idx
  ON public.evidence_holds (tenant_id, target_type, target_id);

-- A hold is never deleted; only expires_at may change (to release a non-legal hold).
CREATE OR REPLACE FUNCTION public.bp_evidence_holds_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'evidence_holds.no_delete' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.id <> OLD.id
     OR NEW.tenant_id <> OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.target_type <> OLD.target_type
     OR NEW.target_id <> OLD.target_id
     OR NEW.purpose <> OLD.purpose
     OR NEW.legal_hold <> OLD.legal_hold
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'evidence_holds.identity_immutable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE public.evidence_holds ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS evidence_holds_guard ON public.evidence_holds;
CREATE TRIGGER evidence_holds_guard
  BEFORE UPDATE OR DELETE ON public.evidence_holds
  FOR EACH ROW EXECUTE FUNCTION public.bp_evidence_holds_guard();

DROP TRIGGER IF EXISTS evidence_holds_no_truncate ON public.evidence_holds;
CREATE TRIGGER evidence_holds_no_truncate
  BEFORE TRUNCATE ON public.evidence_holds
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_f15_append_only_guard();

DROP POLICY IF EXISTS evidence_holds_deny_direct ON public.evidence_holds;
CREATE POLICY evidence_holds_deny_direct ON public.evidence_holds
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.evidence_holds FROM anon, authenticated;

-- ====================================================================
-- Section: g4-files-use
-- ====================================================================
-- BrightPath feature 15 (durable process), group files-use.
-- Spec: features/feature-15-durable-process.md FR-006 (attach), FR-008
-- (cleanup), FR-010 (read), Data Model row file_attachments.
--
-- Ships DORMANT: OWNER-FILE-001 keeps every file operation absent from
-- release 1 and the backend profile gate refuses before any read or claim.
-- Additive only. Applies after 20261112070401_f15_file_objects_reservations.sql
-- (file_objects and its (id, tenant_id, organization_id) scope key).
--
-- * file_attachments       one link from one USABLE object to one business
--                          record and purpose. Unique per (object, record,
--                          purpose); one object links to one record (service
--                          rule, backed by the object-scoped unique below).
-- * file_cleanup_attempts  durable cleanup claims and outcomes. The partial
--                          unique index is the claim CAS: at most one live
--                          CLAIMED row per object, so a duplicate worker loses
--                          the insert. A purge is recorded only after the
--                          provider removal is verified.
CREATE TABLE IF NOT EXISTS public.file_attachments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id        uuid NOT NULL,
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  record_type      text NOT NULL CHECK (record_type ~ '^[a-z][a-z0-9_]{0,63}$'),
  record_id        uuid NOT NULL,
  purpose          text NOT NULL CHECK (purpose ~ '^[a-z][a-z0-9_]{0,63}$'),
  intent_id        uuid NOT NULL,
  created_by       uuid NOT NULL,
  revoked_at       timestamptz NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  -- Same-scope composite FK: the link can never cross tenant or school.
  CONSTRAINT file_attachments_object_fk FOREIGN KEY (object_id, tenant_id, organization_id)
    REFERENCES public.file_objects (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT file_attachments_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT file_attachments_object_record_purpose_key
    UNIQUE (object_id, record_type, record_id, purpose),
  -- One object, one link (active or revoked; a revoked link is not revived).
  CONSTRAINT file_attachments_one_link_per_object_key UNIQUE (object_id),
  CONSTRAINT file_attachments_intent_key UNIQUE (tenant_id, created_by, intent_id),
  CONSTRAINT file_attachments_revoked_after_create
    CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE INDEX IF NOT EXISTS idx_file_attachments_tenant_record
  ON public.file_attachments (tenant_id, organization_id, record_type, record_id);

CREATE TABLE IF NOT EXISTS public.file_cleanup_attempts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id          uuid NOT NULL,
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  claim_token        uuid NOT NULL,
  outcome            text NOT NULL CHECK (outcome IN (
    'CLAIMED', 'PURGED', 'PURGED_ALREADY_ABSENT', 'BLOCKED_REFERENCE',
    'BLOCKED_HOLD', 'STATE_CHANGED', 'UNSAFE_PATH', 'SHARED_PATH',
    'PROVIDER_FAILED', 'INDETERMINATE', 'RESTORE_REVIEW'
  )),
  observed_state     text NOT NULL CHECK (observed_state IN (
    'RESERVED', 'QUARANTINED', 'USABLE', 'REJECTED', 'EXPIRED', 'PURGED'
  )),
  observed_checksum  text NOT NULL CHECK (observed_checksum ~ '^[0-9a-f]{64}$'),
  lease_expires_at   timestamptz NOT NULL,
  next_eligible_at   timestamptz NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  completed_at       timestamptz NULL,
  CONSTRAINT file_cleanup_attempts_object_fk FOREIGN KEY (object_id, tenant_id, organization_id)
    REFERENCES public.file_objects (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT file_cleanup_attempts_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT file_cleanup_attempts_completed_when_closed
    CHECK ((outcome = 'CLAIMED') = (completed_at IS NULL))
);

-- The claim CAS: one live claim per object.
CREATE UNIQUE INDEX IF NOT EXISTS file_cleanup_attempts_one_live_claim
  ON public.file_cleanup_attempts (object_id)
  WHERE outcome = 'CLAIMED';

CREATE INDEX IF NOT EXISTS idx_file_cleanup_attempts_object
  ON public.file_cleanup_attempts (object_id, outcome, next_eligible_at);

CREATE INDEX IF NOT EXISTS idx_file_cleanup_attempts_stale
  ON public.file_cleanup_attempts (lease_expires_at)
  WHERE outcome = 'CLAIMED';

CREATE INDEX IF NOT EXISTS idx_file_objects_cleanup_due
  ON public.file_objects (state, updated_at, id)
  WHERE state IN ('REJECTED', 'EXPIRED') AND legal_hold = false;

ALTER TABLE public.file_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_cleanup_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS file_attachments_deny_direct ON public.file_attachments;
CREATE POLICY file_attachments_deny_direct ON public.file_attachments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS file_cleanup_attempts_deny_direct ON public.file_cleanup_attempts;
CREATE POLICY file_cleanup_attempts_deny_direct ON public.file_cleanup_attempts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.file_attachments FROM anon, authenticated;
REVOKE ALL ON public.file_cleanup_attempts FROM anon, authenticated;
REVOKE ALL ON public.file_attachments FROM service_role;
REVOKE ALL ON public.file_cleanup_attempts FROM service_role;
-- No DELETE: links are revoked, attempts are history.
GRANT SELECT, INSERT, UPDATE ON public.file_attachments TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.file_cleanup_attempts TO service_role;

-- ====================================================================
-- Section: g1-audit-jobs
-- ====================================================================
-- Feature 15 (BPA-DURABLE-PROCESS) FR-002 BP-AUDIT-INTEGRITY-001,
-- FR-003 BP-AUDIT-WRITE-001, FR-005 BP-DURABLE-JOB-EFFECT-001; US-15.1, US-15.2.
--
-- Expand step (1) of the feature-15 rollout: add audit_facts and
-- audit_preattempts, and the feature-95-owned lease columns on job_queue.
-- Legacy audit_logs is untouched and stays readable; legacy rows are never
-- promoted into the chain (they remain LEGACY_UNCHAINED by construction).
--
-- Preconditions: public.tenants, public.organizations (tenant_id, id) unique
-- key, public.job_queue exist.
-- Validation: SELECT count(*) FROM public.audit_facts;  -- 0 after apply
--   and \d public.job_queue shows lease_token, lease_expires_at, effect_id.
-- Restore path: the tables are additive and dormant until code writes them;
--   rollback = redeploy the prior artifact. Dropping them is a reviewed,
--   separate contract migration (audit facts are retained evidence).
-- ---------------------------------------------------------------------------
-- audit_facts: append-only, per-tenant sequenced, hash-chained.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_facts (
  audit_event_id          uuid         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id               uuid         NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  -- ADR-006 leaf school; NULL only for a tenant-level fact, never a wildcard.
  organization_id         uuid,
  sequence                bigint       NOT NULL CHECK (sequence >= 1),
  fact_class              varchar(32)  NOT NULL CHECK (fact_class IN (
    'MUTATION', 'READ', 'DISCLOSURE', 'EFFECT_PREATTEMPT', 'EFFECT_OUTCOME',
    'ACCESS_AUDIT', 'CORRECTION')),
  catalogue_operation_id  varchar(128) NOT NULL,
  intent_id               varchar(128),
  outcome_version         integer      NOT NULL DEFAULT 1 CHECK (outcome_version >= 1),
  principal_type          varchar(32)  NOT NULL CHECK (principal_type IN ('USER', 'SERVICE', 'OPERATOR', 'SYSTEM')),
  principal_id            varchar(128),
  decision                varchar(16)  NOT NULL CHECK (decision IN ('ALLOWED', 'DENIED')),
  reason_category         varchar(64)  NOT NULL,
  purpose                 varchar(64),
  policy_version          varchar(64),
  target_ref              varchar(256),
  corrects_id             uuid,
  occurred_at             timestamptz  NOT NULL DEFAULT now(),
  prev_hash               char(64)     NOT NULL CHECK (prev_hash ~ '^[0-9a-f]{64}$'),
  hash                    char(64)     NOT NULL CHECK (hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT audit_facts_tenant_sequence_key UNIQUE (tenant_id, sequence),
  CONSTRAINT audit_facts_tenant_event_key UNIQUE (tenant_id, audit_event_id),
  CONSTRAINT audit_facts_organization_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  -- Correction = a new fact linked to an original of the SAME tenant.
  CONSTRAINT audit_facts_corrects_fk FOREIGN KEY (tenant_id, corrects_id)
    REFERENCES public.audit_facts (tenant_id, audit_event_id) ON DELETE RESTRICT,
  CONSTRAINT audit_facts_correction_link_chk CHECK (
    (fact_class = 'CORRECTION') = (corrects_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_audit_facts_tenant_org_seq
  ON public.audit_facts (tenant_id, organization_id, sequence DESC);
CREATE INDEX IF NOT EXISTS idx_audit_facts_tenant_occurred
  ON public.audit_facts (tenant_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_facts_tenant_intent
  ON public.audit_facts (tenant_id, intent_id);

-- Append-only guard: no UPDATE, DELETE or TRUNCATE, for any role (including
-- the backend's service_role, which bypasses RLS but not triggers).
CREATE OR REPLACE FUNCTION public.bp_audit_facts_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'audit.facts_append_only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS audit_facts_append_only ON public.audit_facts;
CREATE TRIGGER audit_facts_append_only
  BEFORE UPDATE OR DELETE ON public.audit_facts
  FOR EACH ROW EXECUTE FUNCTION public.bp_audit_facts_append_only_guard();

DROP TRIGGER IF EXISTS audit_facts_no_truncate ON public.audit_facts;
CREATE TRIGGER audit_facts_no_truncate
  BEFORE TRUNCATE ON public.audit_facts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_audit_facts_append_only_guard();

ALTER TABLE public.audit_facts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_facts_deny_direct ON public.audit_facts;
CREATE POLICY audit_facts_deny_direct ON public.audit_facts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON TABLE public.audit_facts FROM anon, authenticated;
-- No UPDATE/DELETE/TRUNCATE grant for the backend either: insert and read only.
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.audit_facts FROM service_role;
GRANT SELECT, INSERT ON TABLE public.audit_facts TO service_role;

-- ---------------------------------------------------------------------------
-- audit_preattempts: durable pre-attempt fact before an external effect.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_preattempts (
  id               uuid         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id        uuid         NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id  uuid,
  effect_id        uuid         NOT NULL,
  intent_id        varchar(128) NOT NULL,
  operation        varchar(128) NOT NULL,
  -- No ROLLED_BACK state exists: rollback of an external effect is never fabricated.
  state            varchar(24)  NOT NULL DEFAULT 'PENDING'
    CHECK (state IN ('PENDING', 'SUCCEEDED', 'FAILED', 'INDETERMINATE')),
  provider_ref     varchar(256),
  created_at       timestamptz  NOT NULL DEFAULT now(),
  updated_at       timestamptz  NOT NULL DEFAULT now(),
  reconciled_at    timestamptz,
  CONSTRAINT audit_preattempts_effect_key UNIQUE (effect_id),
  CONSTRAINT audit_preattempts_organization_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_audit_preattempts_scope_state
  ON public.audit_preattempts (tenant_id, organization_id, state);

-- Identity is immutable and the only allowed state edges are
-- PENDING -> {SUCCEEDED, FAILED, INDETERMINATE} and INDETERMINATE ->
-- {SUCCEEDED, FAILED}; terminal states never change; rows are never deleted.
CREATE OR REPLACE FUNCTION public.bp_audit_preattempts_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'audit.preattempt_retained' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.effect_id IS DISTINCT FROM OLD.effect_id
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.operation IS DISTINCT FROM OLD.operation
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'audit.preattempt_identity_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.state IS DISTINCT FROM OLD.state AND NOT (
       (OLD.state = 'PENDING' AND NEW.state IN ('SUCCEEDED', 'FAILED', 'INDETERMINATE'))
    OR (OLD.state = 'INDETERMINATE' AND NEW.state IN ('SUCCEEDED', 'FAILED'))) THEN
    RAISE EXCEPTION 'audit.preattempt_forbidden_edge' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS audit_preattempts_guard ON public.audit_preattempts;
CREATE TRIGGER audit_preattempts_guard
  BEFORE UPDATE OR DELETE ON public.audit_preattempts
  FOR EACH ROW EXECUTE FUNCTION public.bp_audit_preattempts_guard();

DROP TRIGGER IF EXISTS audit_preattempts_no_truncate ON public.audit_preattempts;
CREATE TRIGGER audit_preattempts_no_truncate
  BEFORE TRUNCATE ON public.audit_preattempts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_audit_preattempts_guard();

ALTER TABLE public.audit_preattempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_preattempts_deny_direct ON public.audit_preattempts;
CREATE POLICY audit_preattempts_deny_direct ON public.audit_preattempts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON TABLE public.audit_preattempts FROM anon, authenticated;
REVOKE DELETE, TRUNCATE ON TABLE public.audit_preattempts FROM service_role;

-- ---------------------------------------------------------------------------
-- job_queue: lease / fencing / effect identity (column names owned by
-- feature 95; IF NOT EXISTS so either feature's migration may land first).
-- ---------------------------------------------------------------------------
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS lease_token uuid;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS claimed_by text;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS effect_id uuid;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS organization_id uuid;

CREATE INDEX IF NOT EXISTS idx_job_queue_status_lease_expires
  ON public.job_queue (status, lease_expires_at);
CREATE INDEX IF NOT EXISTS idx_job_queue_effect_id
  ON public.job_queue (effect_id);

-- job_queue already has RLS enabled and job_queue_deny_direct
-- (20261018040100); restated statically so this migration is self-contained.
ALTER TABLE public.job_queue ENABLE ROW LEVEL SECURITY;

COMMIT;

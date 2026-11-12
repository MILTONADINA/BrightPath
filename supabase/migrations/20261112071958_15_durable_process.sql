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

COMMIT;

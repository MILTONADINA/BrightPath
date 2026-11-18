-- Feature 54 (BPB-API-FILE-ISSUANCE): private file lifecycle hardening and
-- generated-document issuance. Non-activating: release 1 enables no file or
-- issuance operation (OWNER-FILE-001, OWNER-EXPORT-001); this expands the
-- schema so the lifecycle and issuance primitives exist before any profile
-- admits them. Static statements only (no DO blocks or dynamic EXECUTE).
BEGIN;

-- ── file_records: lifecycle state and verified/promoted identity (FR-003..FR-007)
ALTER TABLE public.file_records
  ADD COLUMN IF NOT EXISTS organization_id uuid,
  ADD COLUMN IF NOT EXISTS lifecycle_state text NOT NULL DEFAULT 'QUARANTINED',
  ADD COLUMN IF NOT EXISTS staging_version text,
  ADD COLUMN IF NOT EXISTS verified_digest text,
  ADD COLUMN IF NOT EXISTS verified_bytes bigint,
  ADD COLUMN IF NOT EXISTS verified_signature text,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS promoted_object_ref text,
  ADD COLUMN IF NOT EXISTS promoted_digest text,
  ADD COLUMN IF NOT EXISTS promoted_at timestamptz,
  ADD COLUMN IF NOT EXISTS conflict_id uuid,
  ADD COLUMN IF NOT EXISTS conflict_reason text,
  ADD COLUMN IF NOT EXISTS scan_policy_version text,
  ADD COLUMN IF NOT EXISTS scan_result text,
  ADD COLUMN IF NOT EXISTS scanned_at timestamptz,
  ADD COLUMN IF NOT EXISTS attached_entity_type text,
  ADD COLUMN IF NOT EXISTS attached_entity_id uuid,
  ADD COLUMN IF NOT EXISTS attached_by uuid,
  ADD COLUMN IF NOT EXISTS attached_at timestamptz,
  ADD COLUMN IF NOT EXISTS state_changed_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.file_records
  ADD CONSTRAINT file_records_lifecycle_state_check CHECK (lifecycle_state IN (
    'RESERVED', 'QUARANTINED', 'SCAN_PENDING', 'USABLE', 'REJECTED',
    'EXPIRED', 'CLEANUP_PENDING', 'PURGED', 'CONFLICT'
  )),
  -- No object reaches scan or use unless its promoted bytes equal the verified
  -- bytes (FR-006, data-model rule "promoted_digest = verified_digest").
  ADD CONSTRAINT file_records_promoted_digest_matches CHECK (
    lifecycle_state NOT IN ('SCAN_PENDING', 'USABLE')
    OR (
      verified_digest IS NOT NULL
      AND promoted_digest IS NOT NULL
      AND promoted_object_ref IS NOT NULL
      AND promoted_digest = verified_digest
      AND organization_id IS NOT NULL
    )
  ),
  ADD CONSTRAINT file_records_conflict_identity CHECK (
    lifecycle_state <> 'CONFLICT' OR conflict_id IS NOT NULL
  ),
  -- Attachment happens only from USABLE; an attached object may later move to
  -- CONFLICT (promoted bytes changed) or cleanup, keeping its attachment record.
  ADD CONSTRAINT file_records_attach_requires_usable CHECK (
    attached_entity_id IS NULL
    OR lifecycle_state IN ('USABLE', 'CONFLICT', 'CLEANUP_PENDING', 'PURGED')
  ),
  ADD CONSTRAINT file_records_organization_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id);

CREATE INDEX IF NOT EXISTS idx_file_records_lifecycle_scope
  ON public.file_records (tenant_id, organization_id, lifecycle_state);

-- ── file_upload_intents: reservation bound to an exact school leaf
ALTER TABLE public.file_upload_intents
  ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.file_upload_intents
  ADD CONSTRAINT file_upload_intents_organization_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id);

-- ── issued_documents (FR-008..FR-011)
CREATE TABLE IF NOT EXISTS public.issued_documents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants (id),
  organization_id  uuid NOT NULL,
  subject_type     text NOT NULL CHECK (btrim(subject_type) <> ''),
  subject_id       uuid NOT NULL,
  purpose          text NOT NULL CHECK (btrim(purpose) <> ''),
  state            text NOT NULL DEFAULT 'REQUESTED' CHECK (state IN (
    'REQUESTED', 'SOURCE_FROZEN', 'GENERATING', 'VERIFIED', 'ISSUED',
    'CONFLICT', 'FAILED'
  )),
  template_id      text NOT NULL,
  template_version text NOT NULL,
  locale           text NOT NULL,
  source_digest    text,
  source_set       jsonb,
  artifact_digest  text,
  artifact_ref     text,
  issuer_key_id    text,
  issuer_signature text,
  supersedes_id    uuid,
  conflict_reason  text,
  failure_reason   text,
  attempt_count    integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  intent_id        uuid NOT NULL,
  requested_by     uuid NOT NULL,
  issued_at        timestamptz,
  state_changed_at timestamptz NOT NULL DEFAULT now(),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT issued_documents_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT issued_documents_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT issued_documents_source_version_key
    UNIQUE (tenant_id, purpose, source_digest, template_version),
  CONSTRAINT issued_documents_organization_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id),
  CONSTRAINT issued_documents_supersedes_same_tenant_fk
    FOREIGN KEY (supersedes_id, tenant_id)
    REFERENCES public.issued_documents (id, tenant_id),
  -- Frozen states carry their frozen source binding.
  CONSTRAINT issued_documents_frozen_source CHECK (
    state IN ('REQUESTED', 'FAILED', 'CONFLICT') OR source_digest IS NOT NULL
  ),
  -- Verified and issued documents carry a content address; issued ones also
  -- carry the issuer key binding (FR-011).
  CONSTRAINT issued_documents_verified_artifact CHECK (
    state NOT IN ('VERIFIED', 'ISSUED')
    OR (artifact_digest IS NOT NULL AND artifact_ref IS NOT NULL)
  ),
  CONSTRAINT issued_documents_issuer_binding CHECK (
    state <> 'ISSUED'
    OR (issuer_key_id IS NOT NULL AND issuer_signature IS NOT NULL AND issued_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_issued_documents_scope_state
  ON public.issued_documents (tenant_id, organization_id, state, created_at DESC);

-- An ISSUED row is immutable: its bytes, source binding and issuer binding can
-- never change and it can never be deleted; a correction inserts a new row
-- whose supersedes_id names it.
CREATE OR REPLACE FUNCTION public.issued_documents_immutable_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.state = 'ISSUED' THEN
      RAISE EXCEPTION 'issued document % is immutable', OLD.id
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.state = 'ISSUED' THEN
    RAISE EXCEPTION 'issued document % is immutable', OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS issued_documents_immutable ON public.issued_documents;
CREATE TRIGGER issued_documents_immutable
  BEFORE UPDATE OR DELETE ON public.issued_documents
  FOR EACH ROW EXECUTE FUNCTION public.issued_documents_immutable_guard();

-- Backend-only table: RLS on, every direct client role denied. (The spec also
-- names tenant/school-scoped SELECT policies for non-bypass roles; none is
-- added until a client read path is approved.)
ALTER TABLE public.issued_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.issued_documents FROM anon, authenticated;
DROP POLICY IF EXISTS issued_documents_deny_direct ON public.issued_documents;
CREATE POLICY issued_documents_deny_direct ON public.issued_documents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- file_records / file_upload_intents keep RLS enabled (earlier migrations).
ALTER TABLE public.file_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_upload_intents ENABLE ROW LEVEL SECURITY;

COMMIT;

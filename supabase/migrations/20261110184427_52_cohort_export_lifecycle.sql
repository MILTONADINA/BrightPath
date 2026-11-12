-- BPB-API-COHORT-EXPORT (feature 52): FR-004, FR-006, FR-007, FR-011, FR-014, FR-015.
-- Durable export lifecycle, frozen cohort identifier set, content-addressed artifacts,
-- recipient binding, bounded retrieval grants and append-only disclosure receipts.
-- Spec: features/feature-52-api-cohort-export.md. Additive only; no existing table changes.
-- Every table carries tenant_id and the ADR-006 leaf organization_id; children reference
-- the job through a composite (id, tenant_id, organization_id) key so a child row can
-- never point into another tenant or leaf. RLS is on with deny-direct policies: only the
-- backend (service_role) reads and writes. No export is enabled by this migration.
BEGIN;

-- --------------------------------------------------------------- export_jobs
CREATE TABLE IF NOT EXISTS public.export_jobs (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  requester_id           uuid NOT NULL,
  purpose                text NOT NULL CHECK (purpose IN (
    'DATA_SUBJECT_PORTABILITY', 'ADMINISTRATIVE_REPORT', 'REGULATOR_HANDOVER', 'SUPPORT_EVIDENCE'
  )),
  catalogue_operation_id text NOT NULL CHECK (btrim(catalogue_operation_id) <> ''),
  intent_id              uuid NOT NULL,
  request_digest         text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  state                  text NOT NULL DEFAULT 'REQUESTED' CHECK (state IN (
    'REQUESTED', 'SNAPSHOT_BOUND', 'GENERATING', 'VERIFIED', 'READY', 'PARTIAL',
    'FAILED', 'EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS', 'PURGED'
  )),
  failure_reason         text,
  official_document      boolean NOT NULL DEFAULT false,
  format                 text NOT NULL CHECK (format IN ('csv')),
  locale                 text NOT NULL,
  filters                jsonb NOT NULL CHECK (jsonb_typeof(filters) = 'object'),
  cohort_row_count       integer CHECK (cohort_row_count IS NULL OR cohort_row_count >= 0),
  cohort_digest          text CHECK (cohort_digest IS NULL OR cohort_digest ~ '^[0-9a-f]{64}$'),
  as_of                  timestamptz,
  row_limit              integer NOT NULL CHECK (row_limit > 0),
  byte_limit             integer NOT NULL CHECK (byte_limit > 0),
  completeness           text CHECK (completeness IS NULL OR completeness IN ('COMPLETE', 'PARTIAL')),
  truncation_evidence    jsonb,
  artifact_row_count     integer CHECK (artifact_row_count IS NULL OR artifact_row_count >= 0),
  template_id            text,
  template_version       text,
  artifact_digest        text CHECK (artifact_digest IS NULL OR artifact_digest ~ '^[0-9a-f]{64}$'),
  issuer_key_id          text,
  supersedes_id          uuid,
  expires_at             timestamptz,
  retain_until           timestamptz,
  state_changed_at       timestamptz NOT NULL DEFAULT now(),
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_jobs_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT export_jobs_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT export_jobs_scope_key UNIQUE (id, tenant_id, organization_id),
  -- READY requires a complete render of the whole frozen cohort with a digest (FR-004).
  CONSTRAINT export_jobs_ready_complete CHECK (
    state <> 'READY' OR (
      completeness = 'COMPLETE'
      AND artifact_digest IS NOT NULL
      AND cohort_row_count IS NOT NULL
      AND artifact_row_count = cohort_row_count
    )
  ),
  -- A capped or partial result is labelled PARTIAL with its truncation evidence (FR-007).
  CONSTRAINT export_jobs_partial_evidence CHECK (
    state <> 'PARTIAL' OR (completeness = 'PARTIAL' AND truncation_evidence IS NOT NULL)
  ),
  CONSTRAINT export_jobs_retention_order CHECK (
    retain_until IS NULL OR expires_at IS NULL OR retain_until >= expires_at
  ),
  CONSTRAINT export_jobs_supersedes_fk FOREIGN KEY (supersedes_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id)
);

CREATE INDEX IF NOT EXISTS export_jobs_requester_idx
  ON public.export_jobs (tenant_id, organization_id, requester_id, id);
CREATE INDEX IF NOT EXISTS export_jobs_state_age_idx
  ON public.export_jobs (state, state_changed_at);

-- PARTIAL and FAILED (and every terminal state) can never become READY (FR-004/FR-005).
CREATE OR REPLACE FUNCTION public.export_jobs_guard_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.state = 'READY' AND OLD.state NOT IN ('GENERATING', 'VERIFIED', 'READY') THEN
    RAISE EXCEPTION 'export_jobs: % cannot become READY', OLD.state USING ERRCODE = '23514';
  END IF;
  IF OLD.state IN ('FAILED', 'EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS', 'PURGED')
     AND NEW.state <> OLD.state AND NEW.state <> 'PURGED' THEN
    RAISE EXCEPTION 'export_jobs: % is terminal', OLD.state USING ERRCODE = '23514';
  END IF;
  IF OLD.artifact_digest IS NOT NULL AND NEW.artifact_digest IS NOT NULL
     AND NEW.artifact_digest <> OLD.artifact_digest THEN
    RAISE EXCEPTION 'export_jobs: an issued artifact is never rewritten' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS export_jobs_guard_transition ON public.export_jobs;
CREATE TRIGGER export_jobs_guard_transition
  BEFORE UPDATE ON public.export_jobs
  FOR EACH ROW EXECUTE FUNCTION public.export_jobs_guard_transition();

-- ----------------------------------------------------------- export_artifacts
CREATE TABLE IF NOT EXISTS public.export_artifacts (
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  digest          text NOT NULL CHECK (digest ~ '^[0-9a-f]{64}$'),
  organization_id uuid NOT NULL,
  object_ref      text NOT NULL CHECK (btrim(object_ref) <> ''),
  size_bytes      integer NOT NULL CHECK (size_bytes >= 0),
  format          text NOT NULL CHECK (format IN ('csv')),
  row_count       integer NOT NULL CHECK (row_count >= 0),
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, digest),
  CONSTRAINT export_artifacts_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------- export_recipients
CREATE TABLE IF NOT EXISTS public.export_recipients (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  export_id       uuid NOT NULL,
  recipient_id    uuid NOT NULL,
  confirmed_at    timestamptz,
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_recipients_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT export_recipients_unique UNIQUE (tenant_id, export_id, recipient_id)
);
CREATE INDEX IF NOT EXISTS export_recipients_recipient_idx
  ON public.export_recipients (tenant_id, recipient_id);

-- ---------------------------------------------------------- export_retrievals
CREATE TABLE IF NOT EXISTS public.export_retrievals (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  export_id       uuid NOT NULL,
  requester_id    uuid NOT NULL,
  purpose         text NOT NULL,
  intent_id       uuid,
  request_digest  text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  grant_kind      text NOT NULL CHECK (grant_kind IN ('CAPABILITY', 'PROXY')),
  artifact_digest text NOT NULL CHECK (artifact_digest ~ '^[0-9a-f]{64}$'),
  issued_at       timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL,
  cutoff_boundary text NOT NULL CHECK (cutoff_boundary IN ('REQUEST', 'RANGE', 'CHUNK')),
  revoked_at      timestamptz,
  CONSTRAINT export_retrievals_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT export_retrievals_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT export_retrievals_bounded CHECK (expires_at > issued_at)
);
CREATE INDEX IF NOT EXISTS export_retrievals_export_idx
  ON public.export_retrievals (tenant_id, organization_id, export_id);

-- ------------------------------------------------- export_disclosure_receipts
CREATE TABLE IF NOT EXISTS public.export_disclosure_receipts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  export_id       uuid NOT NULL,
  retrieval_id    uuid NOT NULL,
  requester_id    uuid NOT NULL,
  purpose         text NOT NULL,
  artifact_digest text NOT NULL CHECK (artifact_digest ~ '^[0-9a-f]{64}$'),
  committed_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_disclosure_receipts_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS export_disclosure_receipts_export_idx
  ON public.export_disclosure_receipts (tenant_id, organization_id, export_id);

-- -------------------------------------------------- export_snapshot_members
CREATE TABLE IF NOT EXISTS public.export_snapshot_members (
  tenant_id              uuid NOT NULL,
  organization_id        uuid NOT NULL,
  export_id              uuid NOT NULL,
  ordinal                integer NOT NULL CHECK (ordinal >= 0),
  source_id              uuid NOT NULL,
  source_version         text NOT NULL,
  member_organization_id uuid NOT NULL,
  PRIMARY KEY (export_id, ordinal),
  CONSTRAINT export_snapshot_members_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT export_snapshot_members_source_key UNIQUE (export_id, source_id),
  CONSTRAINT export_snapshot_members_same_leaf CHECK (member_organization_id = organization_id)
);

-- ------------------------------------------------------------------ RLS
ALTER TABLE public.export_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_retrievals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_disclosure_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_snapshot_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS export_jobs_deny_direct ON public.export_jobs;
CREATE POLICY export_jobs_deny_direct ON public.export_jobs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS export_artifacts_deny_direct ON public.export_artifacts;
CREATE POLICY export_artifacts_deny_direct ON public.export_artifacts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS export_recipients_deny_direct ON public.export_recipients;
CREATE POLICY export_recipients_deny_direct ON public.export_recipients
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS export_retrievals_deny_direct ON public.export_retrievals;
CREATE POLICY export_retrievals_deny_direct ON public.export_retrievals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS export_disclosure_receipts_deny_direct ON public.export_disclosure_receipts;
CREATE POLICY export_disclosure_receipts_deny_direct ON public.export_disclosure_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS export_snapshot_members_deny_direct ON public.export_snapshot_members;
CREATE POLICY export_snapshot_members_deny_direct ON public.export_snapshot_members
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.export_jobs FROM anon, authenticated;
REVOKE ALL ON public.export_artifacts FROM anon, authenticated;
REVOKE ALL ON public.export_recipients FROM anon, authenticated;
REVOKE ALL ON public.export_retrievals FROM anon, authenticated;
REVOKE ALL ON public.export_disclosure_receipts FROM anon, authenticated;
REVOKE ALL ON public.export_snapshot_members FROM anon, authenticated;

-- Artifacts are immutable and receipts are append-only for the backend too.
REVOKE ALL ON public.export_artifacts FROM service_role;
GRANT SELECT, INSERT, DELETE ON public.export_artifacts TO service_role;
REVOKE ALL ON public.export_disclosure_receipts FROM service_role;
GRANT SELECT, INSERT ON public.export_disclosure_receipts TO service_role;

COMMIT;

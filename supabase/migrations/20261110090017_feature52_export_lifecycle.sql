-- Feature 52 (BPB-API-COHORT-EXPORT) D3 schema: the export lifecycle, frozen
-- snapshot membership, content-addressed artifacts, recipient binding,
-- retrieval grants and append-only disclosure receipts (FR-004, FR-006, FR-011,
-- FR-014, FR-015; features/feature-52-api-cohort-export.md "Data Model").
--
-- Non-activating: release 1 has no exports (OWNER-EXPORT-001 Option A), so no
-- route writes these tables. Every table is tenant- and leaf-scoped
-- (tenant_id + organization_id), child rows reference their parent through a
-- composite (tenant_id, organization_id, export_id) key, and RLS is enabled with
-- a deny-direct policy for client roles. Only the NestJS backend (service_role)
-- reads and writes them, predicating every query on tenant and school.

-- ---------------------------------------------------------------------------
-- export_jobs: one durable export operation with its lifecycle state.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.export_jobs (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id         uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  requester_id            uuid NOT NULL,
  purpose                 text NOT NULL CHECK (purpose IN (
                            'DATA_SUBJECT_PORTABILITY',
                            'ADMINISTRATIVE_REPORT',
                            'REGULATOR_HANDOVER',
                            'SUPPORT_EVIDENCE')),
  catalogue_operation_id  text NOT NULL,
  intent_id               uuid NOT NULL,
  state                   text NOT NULL DEFAULT 'REQUESTED' CHECK (state IN (
                            'REQUESTED',
                            'SNAPSHOT_BOUND',
                            'GENERATING',
                            'READY',
                            'PARTIAL',
                            'FAILED',
                            'EXPIRED',
                            'REVOKED_FOR_FUTURE_ACCESS',
                            'PURGED',
                            'VERIFIED')),
  filters                 jsonb NOT NULL DEFAULT '{}'::jsonb,
  snapshot_ref            uuid,
  cohort_row_count        integer CHECK (cohort_row_count IS NULL OR cohort_row_count >= 0),
  cohort_digest           text CHECK (cohort_digest IS NULL OR cohort_digest ~ '^[a-f0-9]{64}$'),
  as_of                   timestamptz,
  row_limit               integer NOT NULL CHECK (row_limit > 0),
  byte_limit              bigint NOT NULL CHECK (byte_limit > 0),
  completeness           text CHECK (completeness IS NULL OR completeness IN ('COMPLETE', 'PARTIAL')),
  truncation_evidence     jsonb,
  artifact_row_count      integer CHECK (artifact_row_count IS NULL OR artifact_row_count >= 0),
  template_id             text,
  template_version        text,
  locale                  text,
  artifact_digest         text CHECK (artifact_digest IS NULL OR artifact_digest ~ '^[a-f0-9]{64}$'),
  issuer_key_id           text,
  supersedes_id           uuid,
  expires_at              timestamptz,
  retain_until            timestamptz,
  state_changed_at        timestamptz NOT NULL DEFAULT now(),
  created_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_jobs_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT export_jobs_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT export_jobs_retain_after_expiry CHECK (
    retain_until IS NULL OR expires_at IS NULL OR retain_until >= expires_at),
  -- FR-004/FR-006: READY needs a COMPLETE result whose row count equals the
  -- artifact row count and a bound artifact digest.
  CONSTRAINT export_jobs_ready_is_complete CHECK (
    state <> 'READY' OR (
      completeness = 'COMPLETE'
      AND cohort_row_count IS NOT NULL
      AND artifact_row_count = cohort_row_count
      AND artifact_digest IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS export_jobs_scope_state_idx
  ON public.export_jobs (tenant_id, organization_id, state, created_at DESC, id DESC);

-- PARTIAL, FAILED and the other terminal states can never move to READY (FR-004).
CREATE OR REPLACE FUNCTION public.export_jobs_guard_ready()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.state = 'READY' AND OLD.state IN ('PARTIAL', 'FAILED', 'EXPIRED',
                                           'REVOKED_FOR_FUTURE_ACCESS', 'PURGED') THEN
    RAISE EXCEPTION 'export % cannot move from % to READY', OLD.id, OLD.state
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.state IS DISTINCT FROM NEW.state THEN
    NEW.state_changed_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS export_jobs_guard_ready ON public.export_jobs;
CREATE TRIGGER export_jobs_guard_ready
  BEFORE UPDATE ON public.export_jobs
  FOR EACH ROW EXECUTE FUNCTION public.export_jobs_guard_ready();

-- ---------------------------------------------------------------------------
-- export_snapshot_members: the frozen cohort identifier set bound at
-- SNAPSHOT_BOUND. Generation reads only these rows (FR-006, FR-007).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.export_snapshot_members (
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  export_id       uuid NOT NULL,
  student_id      uuid NOT NULL,
  PRIMARY KEY (export_id, student_id),
  CONSTRAINT export_snapshot_members_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- export_artifacts: content-addressed, immutable bytes in a private bucket.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.export_artifacts (
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  digest          text NOT NULL CHECK (digest ~ '^[a-f0-9]{64}$'),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  bucket          text NOT NULL,
  object_path     text NOT NULL,
  size_bytes      bigint NOT NULL CHECK (size_bytes >= 0),
  format          text NOT NULL CHECK (format IN ('CSV', 'XLSX', 'PDF')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, digest)
);

CREATE OR REPLACE FUNCTION public.export_artifacts_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'export artifacts are immutable; a correction creates a new digest'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS export_artifacts_no_update ON public.export_artifacts;
CREATE TRIGGER export_artifacts_no_update
  BEFORE UPDATE ON public.export_artifacts
  FOR EACH ROW EXECUTE FUNCTION public.export_artifacts_immutable();

-- ---------------------------------------------------------------------------
-- export_recipients: who may retrieve one export, and when that was confirmed
-- or revoked (FR-015 recipient binding).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.export_recipients (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  export_id       uuid NOT NULL,
  recipient_id    uuid NOT NULL,
  role            text NOT NULL,
  confirmed_at    timestamptz,
  revoked_at      timestamptz,
  CONSTRAINT export_recipients_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT export_recipients_once UNIQUE (export_id, recipient_id)
);

-- ---------------------------------------------------------------------------
-- export_retrievals: one bounded grant (capability or proxy) per retrieval.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.export_retrievals (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  export_id       uuid NOT NULL,
  requester_id    uuid NOT NULL,
  purpose         text NOT NULL CHECK (purpose IN (
                    'DATA_SUBJECT_PORTABILITY',
                    'ADMINISTRATIVE_REPORT',
                    'REGULATOR_HANDOVER',
                    'SUPPORT_EVIDENCE')),
  grant_kind      text NOT NULL CHECK (grant_kind IN ('CAPABILITY', 'PROXY')),
  issued_at       timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL,
  cutoff_boundary text,
  revoked_at      timestamptz,
  CONSTRAINT export_retrievals_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT export_retrievals_scope_key UNIQUE (id, tenant_id, organization_id, export_id)
);

-- ---------------------------------------------------------------------------
-- export_disclosure_receipts: append-only disclosure record, committed before
-- or with the grant (FR-011, SC-004).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.export_disclosure_receipts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  export_id       uuid NOT NULL,
  retrieval_id    uuid NOT NULL,
  requester_id    uuid NOT NULL,
  purpose         text NOT NULL,
  artifact_digest text NOT NULL CHECK (artifact_digest ~ '^[a-f0-9]{64}$'),
  committed_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_disclosure_receipts_grant_fk FOREIGN KEY (retrieval_id, tenant_id, organization_id, export_id)
    REFERENCES public.export_retrievals (id, tenant_id, organization_id, export_id)
);

CREATE OR REPLACE FUNCTION public.export_disclosure_receipts_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'disclosure receipts are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS export_disclosure_receipts_no_change ON public.export_disclosure_receipts;
CREATE TRIGGER export_disclosure_receipts_no_change
  BEFORE UPDATE OR DELETE ON public.export_disclosure_receipts
  FOR EACH ROW EXECUTE FUNCTION public.export_disclosure_receipts_append_only();

-- ---------------------------------------------------------------------------
-- RLS: enabled on every table; client roles get no direct access. The backend
-- (service_role) is the only reader and writer.
-- ---------------------------------------------------------------------------
ALTER TABLE public.export_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_snapshot_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_retrievals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_disclosure_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS export_jobs_deny_direct ON public.export_jobs;
CREATE POLICY export_jobs_deny_direct ON public.export_jobs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS export_snapshot_members_deny_direct ON public.export_snapshot_members;
CREATE POLICY export_snapshot_members_deny_direct ON public.export_snapshot_members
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

-- Artifacts sit in a private bucket with no client write grant; receipts are
-- append-only for every role except the backend insert path.
REVOKE ALL ON public.export_artifacts FROM anon, authenticated;
REVOKE ALL ON public.export_disclosure_receipts FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.export_disclosure_receipts FROM PUBLIC;

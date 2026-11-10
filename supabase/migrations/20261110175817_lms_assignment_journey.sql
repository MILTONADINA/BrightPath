-- BPB-LMS-ASSIGNMENT-JOURNEY (feature 64): versioned publication, attempts, lateness facts
-- and results. Additive only (expand step): legacy lms_assignments / assignment_submissions
-- columns are left untouched and read-only until a later contract step.
-- Every table carries tenant_id and the school-leaf organization_id with a composite
-- same-scope foreign key. RLS is on with a deny-direct policy; only service_role reads/writes.
BEGIN;

CREATE TABLE IF NOT EXISTS public.assignment_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  assignment_id uuid NOT NULL REFERENCES public.lms_assignments(id) ON DELETE RESTRICT,
  class_id uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no >= 1),
  title text NOT NULL,
  instructions text,
  max_score numeric(6,2) NOT NULL CHECK (max_score > 0),
  due_at timestamptz,
  resource_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  payload_hash text NOT NULL CHECK (payload_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_versions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assignment_versions_no_key UNIQUE (assignment_id, version_no),
  CONSTRAINT assignment_versions_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE IF NOT EXISTS public.assignment_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  version_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
  effect_digest text NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  published_by uuid NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  audience_hash text NOT NULL CHECK (audience_hash ~ '^[0-9a-f]{64}$'),
  audience_count integer NOT NULL CHECK (audience_count >= 1),
  CONSTRAINT assignment_publications_version_fk FOREIGN KEY (version_id, tenant_id, organization_id)
    REFERENCES public.assignment_versions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT assignment_publications_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT assignment_publications_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE IF NOT EXISTS public.assignment_audience_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  publication_id uuid NOT NULL,
  version_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  recipient_principal_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_audience_publication_fk FOREIGN KEY (publication_id, tenant_id, organization_id)
    REFERENCES public.assignment_publications (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT assignment_audience_member_key UNIQUE (publication_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.assignment_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  publication_id uuid NOT NULL,
  recipient_principal_id uuid NOT NULL,
  channel text NOT NULL CHECK (channel IN ('IN_APP', 'EMAIL', 'SMS', 'PUSH')),
  state text NOT NULL CHECK (state IN ('PENDING', 'PROVIDER_ACCEPTED', 'DELIVERED', 'FAILED', 'INDETERMINATE')),
  idempotency_key text NOT NULL,
  provider_ref text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_deliveries_publication_fk FOREIGN KEY (publication_id, tenant_id, organization_id)
    REFERENCES public.assignment_publications (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT assignment_deliveries_unit_key UNIQUE (publication_id, recipient_principal_id, channel),
  CONSTRAINT assignment_deliveries_effect_key UNIQUE (tenant_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.assignment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  version_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  attempt_no integer NOT NULL CHECK (attempt_no >= 1),
  intent_id uuid NOT NULL,
  idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 128),
  effect_digest text NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  state text NOT NULL CHECK (state IN ('COMMITTED', 'REJECTED', 'PENDING', 'CONFLICTED', 'INDETERMINATE')),
  text_body text,
  link_url text,
  receipt_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_attempts_version_fk FOREIGN KEY (version_id, tenant_id, organization_id)
    REFERENCES public.assignment_versions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT assignment_attempts_no_key UNIQUE (assignment_id, student_id, attempt_no),
  CONSTRAINT assignment_attempts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT assignment_attempts_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE IF NOT EXISTS public.assignment_attempt_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  file_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_attempt_files_attempt_fk FOREIGN KEY (attempt_id, tenant_id, organization_id)
    REFERENCES public.assignment_attempts (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT assignment_attempt_files_key UNIQUE (attempt_id, file_id)
);

CREATE TABLE IF NOT EXISTS public.assignment_extensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  due_at timestamptz NOT NULL,
  reason_code text NOT NULL,
  granted_by uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no >= 1),
  intent_id uuid NOT NULL,
  effect_digest text NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_extensions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assignment_extensions_version_key UNIQUE (assignment_id, student_id, version_no),
  CONSTRAINT assignment_extensions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.assignment_lateness_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  fact_version integer NOT NULL CHECK (fact_version >= 1),
  receipt_at timestamptz NOT NULL,
  school_local_receipt text NOT NULL,
  version_id uuid NOT NULL,
  extension_version integer,
  classification text NOT NULL CHECK (classification IN ('ON_TIME', 'LATE', 'WITHIN_EXTENSION', 'REVIEW_REQUIRED')),
  review_state text NOT NULL CHECK (review_state IN ('NONE', 'OPEN', 'REVIEWED')),
  review_outcome text CHECK (review_outcome IN ('ACCEPT', 'ACCEPT_WITH_EXTENSION', 'APPLY_POLICY', 'REFER')),
  reason_code text,
  decided_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_lateness_attempt_fk FOREIGN KEY (attempt_id, tenant_id, organization_id)
    REFERENCES public.assignment_attempts (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT assignment_lateness_version_key UNIQUE (attempt_id, fact_version)
);

CREATE TABLE IF NOT EXISTS public.assignment_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  attempt_id uuid NOT NULL,
  result_version integer NOT NULL CHECK (result_version >= 1),
  score numeric(6,2) NOT NULL CHECK (score >= 0),
  feedback text,
  state text NOT NULL CHECK (state IN ('DRAFT', 'RETURNED', 'PUBLISHED', 'SUPERSEDED')),
  supersedes_id uuid,
  decided_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  effect_digest text NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  delivery_state text NOT NULL DEFAULT 'PENDING' CHECK (delivery_state IN ('PENDING', 'PROVIDER_ACCEPTED', 'DELIVERED', 'FAILED', 'INDETERMINATE')),
  delivery_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_results_attempt_fk FOREIGN KEY (attempt_id, tenant_id, organization_id)
    REFERENCES public.assignment_attempts (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT assignment_results_version_key UNIQUE (attempt_id, result_version),
  CONSTRAINT assignment_results_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT assignment_results_scope_key UNIQUE (id, tenant_id, organization_id)
);

CREATE TABLE IF NOT EXISTS public.assignment_result_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  result_id uuid NOT NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  read_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assignment_result_reads_result_fk FOREIGN KEY (result_id, tenant_id, organization_id)
    REFERENCES public.assignment_results (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT assignment_result_reads_key UNIQUE (result_id, student_id)
);

ALTER TABLE public.assignment_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_audience_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_attempt_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_extensions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_lateness_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_result_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assignment_versions_deny_direct ON public.assignment_versions;
CREATE POLICY assignment_versions_deny_direct ON public.assignment_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_publications_deny_direct ON public.assignment_publications;
CREATE POLICY assignment_publications_deny_direct ON public.assignment_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_audience_members_deny_direct ON public.assignment_audience_members;
CREATE POLICY assignment_audience_members_deny_direct ON public.assignment_audience_members
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_deliveries_deny_direct ON public.assignment_deliveries;
CREATE POLICY assignment_deliveries_deny_direct ON public.assignment_deliveries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_attempts_deny_direct ON public.assignment_attempts;
CREATE POLICY assignment_attempts_deny_direct ON public.assignment_attempts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_attempt_files_deny_direct ON public.assignment_attempt_files;
CREATE POLICY assignment_attempt_files_deny_direct ON public.assignment_attempt_files
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_extensions_deny_direct ON public.assignment_extensions;
CREATE POLICY assignment_extensions_deny_direct ON public.assignment_extensions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_lateness_facts_deny_direct ON public.assignment_lateness_facts;
CREATE POLICY assignment_lateness_facts_deny_direct ON public.assignment_lateness_facts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_results_deny_direct ON public.assignment_results;
CREATE POLICY assignment_results_deny_direct ON public.assignment_results
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS assignment_result_reads_deny_direct ON public.assignment_result_reads;
CREATE POLICY assignment_result_reads_deny_direct ON public.assignment_result_reads
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.assignment_versions, public.assignment_publications,
  public.assignment_audience_members, public.assignment_deliveries,
  public.assignment_attempts, public.assignment_attempt_files,
  public.assignment_extensions, public.assignment_lateness_facts,
  public.assignment_results, public.assignment_result_reads
  FROM anon, authenticated, service_role;

-- Immutable-by-grant: versions, publications, audience, attempts, files, extensions and
-- lateness facts are append-only. Deliveries and results carry one mutable state column each.
GRANT SELECT, INSERT ON public.assignment_versions, public.assignment_publications,
  public.assignment_audience_members, public.assignment_attempts,
  public.assignment_attempt_files, public.assignment_extensions,
  public.assignment_lateness_facts, public.assignment_result_reads TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.assignment_deliveries, public.assignment_results TO service_role;

COMMIT;

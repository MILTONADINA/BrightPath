-- Feature 83: privacy rights cases, work items, receipts, processing
-- restrictions and append-only correction links (BP-PRIVACY-RIGHTS-001,
-- BP-RIGHTS-ACCESS-001, BP-RIGHTS-CORRECT-001, BP-RIGHTS-RESTRICT-001).
--
-- Additive only. Every table is tenant-scoped (tenant_id NOT NULL), RLS is
-- enabled and no client role may read or write directly: the backend
-- (service_role) is the only writer and it predicates tenant and school
-- explicitly. No retention period or deadline default is stored (LB-08).

BEGIN;

CREATE TABLE IF NOT EXISTS public.rights_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NULL,
  case_type varchar(20) NOT NULL
    CHECK (case_type IN ('ACCESS','PORTABILITY','CORRECTION','RESTRICTION','OBJECTION','ERASURE')),
  status varchar(20) NOT NULL DEFAULT 'RECEIVED'
    CHECK (status IN ('RECEIVED','IDENTITY_VERIFIED','DECIDED','FULFILLING','CLOSED','APPEALED')),
  intake_channel varchar(30) NOT NULL,
  requester_authority varchar(30) NOT NULL
    CHECK (requester_authority IN ('SUBJECT','REPRESENTATIVE','CONTROLLER_INSTRUCTION','UNRELATED','UNVERIFIED')),
  requester_ref uuid NULL,
  authority_evidence_ref varchar(200) NULL,
  subject_digest char(64) NOT NULL,
  subject_ref uuid NULL,
  dedupe_key char(64) NOT NULL,
  jurisdiction_policy_version varchar(100) NULL,
  intake_at timestamptz(6) NOT NULL DEFAULT now(),
  identity_verified_at timestamptz(6) NULL,
  clock_origin_at timestamptz(6) NULL,
  deadline_at timestamptz(6) NULL,
  decision varchar(20) NULL CHECK (decision IS NULL OR decision IN ('GRANTED','PARTIAL','DENIED')),
  decision_reason text NULL,
  appeal_reason text NULL,
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  recorded_by uuid NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  closed_at timestamptz(6) NULL,
  CONSTRAINT uq_rights_cases_id_tenant UNIQUE (id, tenant_id),
  CONSTRAINT uq_rights_cases_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT ck_rights_cases_deadline_needs_policy
    CHECK (deadline_at IS NULL OR jurisdiction_policy_version IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_rights_cases_open_dedupe
  ON public.rights_cases (tenant_id, dedupe_key) WHERE status <> 'CLOSED';
CREATE INDEX IF NOT EXISTS idx_rights_cases_tenant_dedupe
  ON public.rights_cases (tenant_id, dedupe_key);
CREATE INDEX IF NOT EXISTS idx_rights_cases_scope_created
  ON public.rights_cases (tenant_id, organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.rights_work_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  case_id uuid NOT NULL,
  store varchar(20) NOT NULL
    CHECK (store IN ('DATABASE','AUTH','STORAGE','SEARCH','CACHE','DEVICE','PROVIDER','BACKUP','TOMBSTONE')),
  state varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (state IN ('PENDING','DONE','FAILED','EXCEPTED')),
  lawful_exception_ref varchar(200) NULL,
  retries integer NOT NULL DEFAULT 0 CHECK (retries >= 0),
  attempt_ids varchar(100)[] NOT NULL DEFAULT '{}',
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_rights_work_items_case_store UNIQUE (case_id, store),
  CONSTRAINT fk_rights_work_items_case FOREIGN KEY (case_id, tenant_id)
    REFERENCES public.rights_cases (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT ck_rights_work_items_exception_basis
    CHECK (state <> 'EXCEPTED' OR lawful_exception_ref IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_rights_work_items_tenant_case
  ON public.rights_work_items (tenant_id, case_id);

CREATE TABLE IF NOT EXISTS public.rights_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  case_id uuid NOT NULL UNIQUE,
  copies jsonb NOT NULL,
  notice text NOT NULL,
  appeal_path text NOT NULL,
  closed_at timestamptz(6) NOT NULL DEFAULT now(),
  issued_by uuid NOT NULL,
  CONSTRAINT fk_rights_receipts_case FOREIGN KEY (case_id, tenant_id)
    REFERENCES public.rights_cases (id, tenant_id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_rights_receipts_case_tenant
  ON public.rights_receipts (case_id, tenant_id);
CREATE INDEX IF NOT EXISTS idx_rights_receipts_tenant
  ON public.rights_receipts (tenant_id);

CREATE TABLE IF NOT EXISTS public.processing_restrictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NULL,
  case_id uuid NULL,
  subject_ref uuid NOT NULL,
  purpose varchar(100) NOT NULL,
  data_classes varchar(50)[] NOT NULL CHECK (cardinality(data_classes) > 0),
  exceptions jsonb NOT NULL DEFAULT '[]'::jsonb,
  effective_from timestamptz(6) NOT NULL,
  lifted_at timestamptz(6) NULL,
  lifted_by uuid NULL,
  lift_reason text NULL,
  version integer NOT NULL DEFAULT 1,
  intent_id uuid NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_processing_restrictions_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT fk_processing_restrictions_case FOREIGN KEY (case_id, tenant_id)
    REFERENCES public.rights_cases (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT ck_processing_restrictions_lift_after
    CHECK (lifted_at IS NULL OR lifted_at >= effective_from)
);
CREATE INDEX IF NOT EXISTS idx_processing_restrictions_subject_purpose
  ON public.processing_restrictions (tenant_id, subject_ref, purpose);
CREATE INDEX IF NOT EXISTS idx_processing_restrictions_scope_created
  ON public.processing_restrictions (tenant_id, organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.correction_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  case_id uuid NOT NULL,
  fact_domain varchar(30) NOT NULL,
  superseded_fact_ref varchar(200) NOT NULL,
  new_fact_ref varchar(200) NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  propagation jsonb NOT NULL DEFAULT '[]'::jsonb,
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT uq_correction_links_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT fk_correction_links_case FOREIGN KEY (case_id, tenant_id)
    REFERENCES public.rights_cases (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT ck_correction_links_distinct CHECK (superseded_fact_ref <> new_fact_ref)
);
CREATE INDEX IF NOT EXISTS idx_correction_links_tenant_case
  ON public.correction_links (tenant_id, case_id);

-- Append-only: a correction link and a closure receipt are never rewritten.
CREATE OR REPLACE FUNCTION public.f83_refuse_append_only_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % refused', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_correction_links_append_only ON public.correction_links;
CREATE TRIGGER trg_correction_links_append_only
  BEFORE UPDATE OR DELETE ON public.correction_links
  FOR EACH ROW EXECUTE FUNCTION public.f83_refuse_append_only_change();

DROP TRIGGER IF EXISTS trg_rights_receipts_append_only ON public.rights_receipts;
CREATE TRIGGER trg_rights_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.rights_receipts
  FOR EACH ROW EXECUTE FUNCTION public.f83_refuse_append_only_change();

DROP TRIGGER IF EXISTS trg_rights_work_items_no_delete ON public.rights_work_items;
CREATE TRIGGER trg_rights_work_items_no_delete
  BEFORE DELETE ON public.rights_work_items
  FOR EACH ROW EXECUTE FUNCTION public.f83_refuse_append_only_change();

-- RLS on, deny every direct client path (static statements, no loops).
ALTER TABLE public.rights_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rights_work_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rights_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.correction_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rights_cases_deny_direct ON public.rights_cases;
CREATE POLICY rights_cases_deny_direct ON public.rights_cases
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS rights_work_items_deny_direct ON public.rights_work_items;
CREATE POLICY rights_work_items_deny_direct ON public.rights_work_items
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS rights_receipts_deny_direct ON public.rights_receipts;
CREATE POLICY rights_receipts_deny_direct ON public.rights_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS processing_restrictions_deny_direct ON public.processing_restrictions;
CREATE POLICY processing_restrictions_deny_direct ON public.processing_restrictions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS correction_links_deny_direct ON public.correction_links;
CREATE POLICY correction_links_deny_direct ON public.correction_links
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.rights_cases FROM anon, authenticated;
REVOKE ALL ON public.rights_work_items FROM anon, authenticated;
REVOKE ALL ON public.rights_receipts FROM anon, authenticated;
REVOKE ALL ON public.processing_restrictions FROM anon, authenticated;
REVOKE ALL ON public.correction_links FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.f83_refuse_append_only_change() FROM PUBLIC;

COMMIT;

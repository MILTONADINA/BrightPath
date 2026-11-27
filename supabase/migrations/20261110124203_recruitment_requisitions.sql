-- BPA-RECRUITMENT (features/feature-32-recruitment.md) FR-007..FR-010.
--
-- 1. recruitment_policy_versions: the approved job, employment and outreach
--    policy per leaf school. Values come from the school and counsel (LB-07/
--    LB-08), never from BrightPath, so the table has NO seeded rows and no
--    default. Until a row is approved, publication is refused with
--    RECRUITMENT.REQUISITION.POLICY_NOT_CONFIGURED.
-- 2. recruitment_requisitions: one row per requisition VERSION. A draft carries
--    a `revision` that every edit increments (compare-and-set target for
--    publication: a stale review is refused). At most one version per
--    requisition_key is `published` (partial unique index). Superseded versions
--    are retained, never edited or deleted.
-- 3. recruitment_operation_intents: durable idempotency for every mutation
--    (create, edit, publish, supersede), bound to an operation and a semantic
--    digest. A reused intent with a different digest is a conflict.
--
-- All tables are tenant- and school-scoped (tenant_id, organization_id) with
-- composite same-scope foreign keys, and RLS is enabled.

-- ============================================================
-- recruitment_policy_versions
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version_no integer NOT NULL CHECK (version_no > 0),
  policy_reference text NOT NULL CHECK (length(policy_reference) BETWEEN 1 AND 255),
  approved_by_user_id uuid,
  approved_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_policy_versions_one_per_version UNIQUE (tenant_id, organization_id, version_no),
  CONSTRAINT recruitment_policy_versions_scope_identity UNIQUE (tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_recruitment_policy_versions_tenant
  ON public.recruitment_policy_versions (tenant_id);

ALTER TABLE public.recruitment_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_policy_versions_select_tenant" ON public.recruitment_policy_versions;
CREATE POLICY "recruitment_policy_versions_select_tenant" ON public.recruitment_policy_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_policy_versions_insert_tenant" ON public.recruitment_policy_versions;
CREATE POLICY "recruitment_policy_versions_insert_tenant" ON public.recruitment_policy_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- recruitment_requisitions
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_requisitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  requisition_key uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  status text NOT NULL CHECK (status IN ('draft', 'published', 'superseded', 'closed')),
  purpose text CHECK (purpose IS NULL OR length(purpose) BETWEEN 1 AND 500),
  essential_criteria jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(essential_criteria) = 'array'),
  location text CHECK (location IS NULL OR length(location) BETWEEN 1 AND 255),
  terms_ref text CHECK (terms_ref IS NULL OR length(terms_ref) BETWEEN 1 AND 255),
  compensation_min numeric(20,4) CHECK (compensation_min IS NULL OR compensation_min >= 0),
  compensation_max numeric(20,4) CHECK (compensation_max IS NULL OR compensation_max >= 0),
  currency char(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  reviewer_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(reviewer_ids) = 'array'),
  conflict_declarations jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(conflict_declarations) = 'array'),
  outreach_channels jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(outreach_channels) = 'array'),
  policy_version_no integer,
  created_by_user_id uuid,
  published_by_user_id uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_requisitions_compensation_order CHECK (
    compensation_min IS NULL OR compensation_max IS NULL OR compensation_min <= compensation_max
  ),
  CONSTRAINT recruitment_requisitions_published_stamp CHECK (
    status <> 'published' OR (published_at IS NOT NULL AND published_by_user_id IS NOT NULL)
  ),
  CONSTRAINT recruitment_requisitions_one_per_version UNIQUE (tenant_id, organization_id, requisition_key, version_no),
  CONSTRAINT recruitment_requisitions_scope_identity UNIQUE (tenant_id, organization_id, id)
);

-- At most one published version per requisition at any time (FR-010).
CREATE UNIQUE INDEX IF NOT EXISTS recruitment_requisitions_one_published
  ON public.recruitment_requisitions (tenant_id, organization_id, requisition_key)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_recruitment_requisitions_tenant
  ON public.recruitment_requisitions (tenant_id);

ALTER TABLE public.recruitment_requisitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_requisitions_select_tenant" ON public.recruitment_requisitions;
CREATE POLICY "recruitment_requisitions_select_tenant" ON public.recruitment_requisitions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_requisitions_insert_tenant" ON public.recruitment_requisitions;
CREATE POLICY "recruitment_requisitions_insert_tenant" ON public.recruitment_requisitions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_requisitions_update_tenant" ON public.recruitment_requisitions;
CREATE POLICY "recruitment_requisitions_update_tenant" ON public.recruitment_requisitions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- recruitment_operation_intents
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_operation_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN (
    'requisition.create', 'requisition.edit', 'requisition.publish', 'requisition.supersede'
  )),
  digest text NOT NULL CHECK (length(digest) = 64),
  requisition_id uuid NOT NULL,
  actor_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_operation_intents_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_operation_intents_requisition_scope FOREIGN KEY (tenant_id, organization_id, requisition_id)
    REFERENCES public.recruitment_requisitions (tenant_id, organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.recruitment_operation_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_operation_intents_select_tenant" ON public.recruitment_operation_intents;
CREATE POLICY "recruitment_operation_intents_select_tenant" ON public.recruitment_operation_intents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_operation_intents_insert_tenant" ON public.recruitment_operation_intents;
CREATE POLICY "recruitment_operation_intents_insert_tenant" ON public.recruitment_operation_intents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

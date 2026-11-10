-- BPA-RECRUITMENT (features/feature-32-recruitment.md) FR-002 and FR-003.
--
-- 1. recruitment_offers: one immutable offer per terms version. The terms
--    columns and terms_digest are written once and never updated; only `state`
--    and the decision columns move, and only from `issued` (compare-and-set in
--    the service). An offer references a PUBLISHED requisition of the same
--    tenant and school (composite same-scope foreign key).
-- 2. recruitment_employment_relationships: the employment created by a completed
--    conversion. It has NO user, role, grant or account column (FR-002): a
--    hiring outcome never creates system access.
-- 3. recruitment_employment_conversions: one conversion per offer; `abandoned`
--    is an explicit, recoverable state, and `completed` links the single
--    employment relationship.
-- 4. recruitment_offer_operation_intents: durable idempotency for offer and
--    conversion mutations, bound to an operation and a semantic digest.
--
-- Every table is tenant- and school-scoped with composite same-scope foreign
-- keys and RLS enabled. No person, payee or role row is created here.

-- ============================================================
-- recruitment_offers
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  requisition_id uuid NOT NULL,
  candidate_ref text NOT NULL CHECK (length(candidate_ref) BETWEEN 1 AND 255),
  compensation_min numeric(20,4) NOT NULL CHECK (compensation_min >= 0),
  compensation_max numeric(20,4) NOT NULL CHECK (compensation_max >= 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  start_date date NOT NULL,
  terms_ref text NOT NULL CHECK (length(terms_ref) BETWEEN 1 AND 255),
  terms_digest text NOT NULL CHECK (length(terms_digest) = 64),
  state text NOT NULL DEFAULT 'issued' CHECK (state IN ('issued', 'accepted', 'rejected', 'withdrawn')),
  decision_evidence_ref text CHECK (decision_evidence_ref IS NULL OR length(decision_evidence_ref) BETWEEN 1 AND 255),
  decided_at timestamptz,
  decided_by_user_id uuid,
  issued_by_user_id uuid NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_offers_compensation_order CHECK (compensation_min <= compensation_max),
  CONSTRAINT recruitment_offers_decided_stamp CHECK ((state = 'issued') = (decided_at IS NULL)),
  CONSTRAINT recruitment_offers_accepted_evidence CHECK (state <> 'accepted' OR decision_evidence_ref IS NOT NULL),
  CONSTRAINT recruitment_offers_scope_identity UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT recruitment_offers_requisition_scope FOREIGN KEY (tenant_id, organization_id, requisition_id)
    REFERENCES public.recruitment_requisitions (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_offers_tenant ON public.recruitment_offers (tenant_id);

ALTER TABLE public.recruitment_offers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_offers_select_tenant" ON public.recruitment_offers;
CREATE POLICY "recruitment_offers_select_tenant" ON public.recruitment_offers
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_offers_insert_tenant" ON public.recruitment_offers;
CREATE POLICY "recruitment_offers_insert_tenant" ON public.recruitment_offers
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_offers_update_tenant" ON public.recruitment_offers;
CREATE POLICY "recruitment_offers_update_tenant" ON public.recruitment_offers
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- recruitment_employment_relationships (FR-002: no role, grant or account column)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_employment_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offer_id uuid NOT NULL,
  candidate_ref text NOT NULL CHECK (length(candidate_ref) BETWEEN 1 AND 255),
  start_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_employment_one_per_offer UNIQUE (tenant_id, organization_id, offer_id),
  CONSTRAINT recruitment_employment_scope_identity UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT recruitment_employment_offer_scope FOREIGN KEY (tenant_id, organization_id, offer_id)
    REFERENCES public.recruitment_offers (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_employment_tenant ON public.recruitment_employment_relationships (tenant_id);

ALTER TABLE public.recruitment_employment_relationships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_employment_select_tenant" ON public.recruitment_employment_relationships;
CREATE POLICY "recruitment_employment_select_tenant" ON public.recruitment_employment_relationships
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_employment_insert_tenant" ON public.recruitment_employment_relationships;
CREATE POLICY "recruitment_employment_insert_tenant" ON public.recruitment_employment_relationships
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- recruitment_employment_conversions
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_employment_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offer_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('completed', 'abandoned')),
  employment_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_conversions_completed_employment CHECK ((state = 'completed') = (employment_id IS NOT NULL)),
  CONSTRAINT recruitment_conversions_one_per_offer UNIQUE (tenant_id, organization_id, offer_id),
  CONSTRAINT recruitment_conversions_offer_scope FOREIGN KEY (tenant_id, organization_id, offer_id)
    REFERENCES public.recruitment_offers (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT recruitment_conversions_employment_scope FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.recruitment_employment_relationships (tenant_id, organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.recruitment_employment_conversions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_conversions_select_tenant" ON public.recruitment_employment_conversions;
CREATE POLICY "recruitment_conversions_select_tenant" ON public.recruitment_employment_conversions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_conversions_insert_tenant" ON public.recruitment_employment_conversions;
CREATE POLICY "recruitment_conversions_insert_tenant" ON public.recruitment_employment_conversions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_conversions_update_tenant" ON public.recruitment_employment_conversions;
CREATE POLICY "recruitment_conversions_update_tenant" ON public.recruitment_employment_conversions
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- recruitment_offer_operation_intents
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_offer_operation_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN (
    'offer.issue', 'offer.accept', 'offer.reject', 'offer.withdraw',
    'conversion.complete', 'conversion.abandon'
  )),
  digest text NOT NULL CHECK (length(digest) = 64),
  offer_id uuid NOT NULL,
  actor_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_offer_intents_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_offer_intents_offer_scope FOREIGN KEY (tenant_id, organization_id, offer_id)
    REFERENCES public.recruitment_offers (tenant_id, organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.recruitment_offer_operation_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_offer_intents_select_tenant" ON public.recruitment_offer_operation_intents;
CREATE POLICY "recruitment_offer_intents_select_tenant" ON public.recruitment_offer_operation_intents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_offer_intents_insert_tenant" ON public.recruitment_offer_operation_intents;
CREATE POLICY "recruitment_offer_intents_insert_tenant" ON public.recruitment_offer_operation_intents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

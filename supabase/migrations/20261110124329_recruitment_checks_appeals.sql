-- BPA-RECRUITMENT (features/feature-32-recruitment.md FR-006, FR-018).
--
-- 1. recruitment_checks: a reference, background or safeguarding check on one
--    application. It records a legal basis (consent or other legal basis), the
--    source, whether the source is verified, why it is relevant, and a dispute
--    state. The audience is `restricted`. A check informs a decision only while
--    verified, relevant and not under an open or upheld dispute (the service
--    reads dispute_state; this table never decides anything).
-- 2. recruitment_check_intents: durable idempotency for recording a check,
--    opening a dispute and resolving it (intent_id + semantic digest).
-- 3. recruitment_appeals: an applicant appeal or correction request on a
--    decision. It is append-only and copies the original decision's outcome and
--    evidence digest, so the original decision and its evidence are retained and
--    never replaced (FR-018). Recording an appeal writes only this table and its
--    audit row: no offer, conversion, grant or notification.
--
-- Every table is tenant- and school-scoped with composite same-scope foreign
-- keys and RLS enabled.

CREATE TABLE IF NOT EXISTS public.recruitment_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('reference', 'background', 'safeguarding')),
  basis text NOT NULL CHECK (basis IN ('consent', 'legal_basis')),
  source_ref text NOT NULL CHECK (length(source_ref) BETWEEN 1 AND 255),
  verified_source boolean NOT NULL,
  relevance_note text NOT NULL CHECK (length(relevance_note) BETWEEN 1 AND 500),
  dispute_state text NOT NULL DEFAULT 'none' CHECK (dispute_state IN ('none', 'open', 'upheld', 'resolved_allowed')),
  audience text NOT NULL DEFAULT 'restricted' CHECK (audience = 'restricted'),
  recorded_by_user_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  dispute_changed_at timestamptz,
  CONSTRAINT recruitment_checks_scope_identity UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT recruitment_checks_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_checks_tenant ON public.recruitment_checks (tenant_id);
CREATE INDEX IF NOT EXISTS idx_recruitment_checks_application ON public.recruitment_checks (tenant_id, application_id);

ALTER TABLE public.recruitment_checks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_checks_select_tenant" ON public.recruitment_checks;
CREATE POLICY "recruitment_checks_select_tenant" ON public.recruitment_checks
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_checks_insert_tenant" ON public.recruitment_checks;
CREATE POLICY "recruitment_checks_insert_tenant" ON public.recruitment_checks
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.recruitment_check_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('check.record', 'check.dispute', 'check.resolve')),
  digest text NOT NULL CHECK (length(digest) = 64),
  check_id uuid NOT NULL,
  actor_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_check_intents_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_check_intents_check_scope FOREIGN KEY (tenant_id, organization_id, check_id)
    REFERENCES public.recruitment_checks (tenant_id, organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.recruitment_check_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_check_intents_select_tenant" ON public.recruitment_check_intents;
CREATE POLICY "recruitment_check_intents_select_tenant" ON public.recruitment_check_intents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_check_intents_insert_tenant" ON public.recruitment_check_intents;
CREATE POLICY "recruitment_check_intents_insert_tenant" ON public.recruitment_check_intents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.recruitment_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  decision_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('appeal', 'correction')),
  statement text NOT NULL CHECK (length(statement) BETWEEN 1 AND 2000),
  original_evidence_digest text NOT NULL CHECK (length(original_evidence_digest) = 64),
  original_outcome text NOT NULL,
  intent_id uuid NOT NULL,
  digest text NOT NULL CHECK (length(digest) = 64),
  recorded_by_user_id uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_appeals_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_appeals_decision_scope FOREIGN KEY (tenant_id, organization_id, decision_id)
    REFERENCES public.recruitment_decisions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT recruitment_appeals_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_appeals_tenant ON public.recruitment_appeals (tenant_id);
CREATE INDEX IF NOT EXISTS idx_recruitment_appeals_decision ON public.recruitment_appeals (tenant_id, decision_id);

CREATE OR REPLACE FUNCTION public.recruitment_appeals_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'recruitment appeals are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS recruitment_appeals_no_update ON public.recruitment_appeals;
CREATE TRIGGER recruitment_appeals_no_update
  BEFORE UPDATE OR DELETE ON public.recruitment_appeals
  FOR EACH ROW EXECUTE FUNCTION public.recruitment_appeals_append_only();

ALTER TABLE public.recruitment_appeals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_appeals_select_tenant" ON public.recruitment_appeals;
CREATE POLICY "recruitment_appeals_select_tenant" ON public.recruitment_appeals
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_appeals_insert_tenant" ON public.recruitment_appeals;
CREATE POLICY "recruitment_appeals_insert_tenant" ON public.recruitment_appeals
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

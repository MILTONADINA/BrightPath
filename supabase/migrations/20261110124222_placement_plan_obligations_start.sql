-- feature-92 FR-005/FR-006: plan-owned duration, attendance and evidence
-- obligations, and an immutable placement start bound to them.
--
-- * placement_plan_obligations: versioned, append-only obligations published by
--   the plan. There is NO default: a placement with no published obligations
--   cannot start (the Blueprint's three-to-six months is non-normative).
-- * placement_starts: one immutable start per placement, recording the exact
--   obligations it was started under and the approval it relied on.
-- * industry_attachments.under_review: set when a start is refused because
--   current authority no longer holds, cleared by a later successful start.

BEGIN;

ALTER TABLE public.industry_attachments
  ADD COLUMN IF NOT EXISTS under_review boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.placement_plan_obligations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  intent_id varchar(128) NOT NULL,
  duration_days integer NOT NULL CHECK (duration_days > 0),
  attendance_min_percent integer NOT NULL CHECK (attendance_min_percent BETWEEN 0 AND 100),
  log_frequency_days integer NOT NULL CHECK (log_frequency_days > 0),
  min_evidence_items integer NOT NULL CHECK (min_evidence_items >= 1),
  evidence_obligations jsonb NOT NULL DEFAULT '[]'::jsonb,
  published_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_plan_obligations_version_key UNIQUE (tenant_id, placement_id, version),
  CONSTRAINT placement_plan_obligations_intent_key UNIQUE (tenant_id, placement_id, intent_id)
);

ALTER TABLE public.placement_plan_obligations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_plan_obligations_select_tenant" ON public.placement_plan_obligations;
CREATE POLICY "placement_plan_obligations_select_tenant" ON public.placement_plan_obligations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_plan_obligations_insert_tenant" ON public.placement_plan_obligations;
CREATE POLICY "placement_plan_obligations_insert_tenant" ON public.placement_plan_obligations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.placement_starts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  intent_id varchar(128) NOT NULL,
  approval_id uuid NOT NULL REFERENCES public.placement_approvals(id) ON DELETE RESTRICT,
  obligations_id uuid NOT NULL REFERENCES public.placement_plan_obligations(id) ON DELETE RESTRICT,
  obligations_version integer NOT NULL,
  duration_days integer NOT NULL,
  attendance_min_percent integer NOT NULL,
  log_frequency_days integer NOT NULL,
  min_evidence_items integer NOT NULL,
  evidence_obligations jsonb NOT NULL DEFAULT '[]'::jsonb,
  started_by uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_starts_placement_key UNIQUE (tenant_id, placement_id),
  CONSTRAINT placement_starts_intent_key UNIQUE (tenant_id, placement_id, intent_id)
);

ALTER TABLE public.placement_starts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_starts_select_tenant" ON public.placement_starts;
CREATE POLICY "placement_starts_select_tenant" ON public.placement_starts
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_starts_insert_tenant" ON public.placement_starts;
CREATE POLICY "placement_starts_insert_tenant" ON public.placement_starts
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP TRIGGER IF EXISTS placement_plan_obligations_append_only ON public.placement_plan_obligations;
CREATE TRIGGER placement_plan_obligations_append_only
  BEFORE UPDATE OR DELETE ON public.placement_plan_obligations
  FOR EACH ROW EXECUTE FUNCTION public.placement_append_only_guard();

DROP TRIGGER IF EXISTS placement_starts_append_only ON public.placement_starts;
CREATE TRIGGER placement_starts_append_only
  BEFORE UPDATE OR DELETE ON public.placement_starts
  FOR EACH ROW EXECUTE FUNCTION public.placement_append_only_guard();

COMMIT;

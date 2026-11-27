-- BP-EMPLOYMENT-EXIT-CUSTODY-001 / BP-EMPLOYMENT-WAGE-RIGHTS-001 (feature-16 US-16.6, FR-008, FR-019).
--
-- employment_exit_work_items: each asset return, handover, retention, payslip-access
-- preservation or disputed-debt / missing-asset record is its own resumable item tied
-- to one attributable exit transition. An item is opened once per intent and completed
-- once; it never holds wages or touches payroll (FR-019). Backend-only (service_role
-- bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.employment_exit_work_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  exit_transition_id uuid NOT NULL,
  item_kind text NOT NULL CHECK (item_kind IN (
    'asset_return', 'handover', 'retention', 'payslip_access', 'disputed_debt', 'missing_asset'
  )),
  intent_id uuid NOT NULL,
  evidence_ref text NULL CHECK (evidence_ref IS NULL OR char_length(btrim(evidence_ref)) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  opened_by uuid NOT NULL,
  completed_by uuid NULL,
  completed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_exit_work_items_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_exit_work_items_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT employment_exit_work_items_transition_tenant_fk FOREIGN KEY (exit_transition_id, tenant_id)
    REFERENCES public.employment_transitions (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT employment_exit_work_items_completion_complete CHECK (
    (status = 'open' AND completed_by IS NULL AND completed_at IS NULL)
    OR (status = 'done' AND completed_by IS NOT NULL AND completed_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_employment_exit_work_items_transition
  ON public.employment_exit_work_items (tenant_id, exit_transition_id, created_at);

-- Items may only move open -> done once; identity, kind and intent never change.
CREATE OR REPLACE FUNCTION public.employment_exit_work_item_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'employment_exit_work_items rows are append-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.status <> 'open'
     OR NEW.status <> 'done'
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.staff_id IS DISTINCT FROM OLD.staff_id
     OR NEW.exit_transition_id IS DISTINCT FROM OLD.exit_transition_id
     OR NEW.item_kind IS DISTINCT FROM OLD.item_kind
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.opened_by IS DISTINCT FROM OLD.opened_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'exit work item identity is immutable and completes once'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS employment_exit_work_items_guard ON public.employment_exit_work_items;
CREATE TRIGGER employment_exit_work_items_guard
  BEFORE UPDATE OR DELETE ON public.employment_exit_work_items
  FOR EACH ROW EXECUTE FUNCTION public.employment_exit_work_item_guard();

ALTER TABLE public.employment_exit_work_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_exit_work_items_deny_direct ON public.employment_exit_work_items;
CREATE POLICY employment_exit_work_items_deny_direct ON public.employment_exit_work_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

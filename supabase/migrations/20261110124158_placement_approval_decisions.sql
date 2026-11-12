-- FR-004 (feature-92-tvet-placement): placement approval is a recorded, idempotent,
-- append-only decision bound to the exact placement base version and the proposer.
--
-- * industry_attachments gains proposed_by (the actor who proposed the placement;
--   NULL on rows created before this migration, which therefore carry no proposer
--   to conflict with) and placement_version (the base version CAS guard).
-- * placement_approvals is an immutable fact table: one row per intent per placement.
--   A retried intent returns the stored row; a second decision cannot overwrite it.

BEGIN;

ALTER TABLE public.industry_attachments
  ADD COLUMN IF NOT EXISTS proposed_by uuid NULL,
  ADD COLUMN IF NOT EXISTS placement_version integer NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS public.placement_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  intent_id varchar(128) NOT NULL,
  base_version integer NOT NULL,
  actor_id uuid NOT NULL,
  reason text NOT NULL,
  evidence_versions jsonb NOT NULL DEFAULT '{}'::jsonb,
  supersedes uuid NULL REFERENCES public.placement_approvals(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_approvals_intent_key UNIQUE (tenant_id, placement_id, intent_id)
);

ALTER TABLE public.placement_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_approvals_select_tenant" ON public.placement_approvals;
CREATE POLICY "placement_approvals_select_tenant" ON public.placement_approvals
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_approvals_insert_tenant" ON public.placement_approvals;
CREATE POLICY "placement_approvals_insert_tenant" ON public.placement_approvals
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- Append-only: no UPDATE or DELETE policy exists for non-bypass roles, and the
-- trigger also stops service_role (which bypasses RLS) from rewriting a decision.
CREATE OR REPLACE FUNCTION public.placement_approvals_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'placement_approvals is append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS placement_approvals_append_only ON public.placement_approvals;
CREATE TRIGGER placement_approvals_append_only
  BEFORE UPDATE OR DELETE ON public.placement_approvals
  FOR EACH ROW EXECUTE FUNCTION public.placement_approvals_append_only();

COMMIT;

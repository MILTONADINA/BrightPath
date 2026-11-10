-- FR-024 / US-90.12 (BP-BLUEPRINT-0590-001): support-plan data is purpose-partitioned
-- from the minimum standing projection and is readable only through a separate grant.
-- support_grants are bound to one learner, one grantee and one purpose with an expiry;
-- revocation is the only update and is one-way. support_plans are append-only.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.support_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  grantee_id uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  purpose text NOT NULL CHECK (purpose = 'support_plan_delivery'),
  intent_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz NULL,
  granted_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  granted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT support_grants_expiry_after_grant CHECK (expires_at > granted_at),
  CONSTRAINT support_grants_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS support_grants_student_idx
  ON public.support_grants (tenant_id, student_id);

CREATE INDEX IF NOT EXISTS support_grants_grantee_id_fk_idx
  ON public.support_grants (grantee_id);

CREATE INDEX IF NOT EXISTS support_grants_granted_by_fk_idx
  ON public.support_grants (granted_by);

CREATE OR REPLACE FUNCTION public.support_grants_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'support_grants rows are never deleted'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.revoked_at IS NOT NULL
     OR NEW.revoked_at IS NULL
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.student_id IS DISTINCT FROM OLD.student_id
     OR NEW.grantee_id IS DISTINCT FROM OLD.grantee_id
     OR NEW.purpose IS DISTINCT FROM OLD.purpose
     OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id THEN
    RAISE EXCEPTION 'support_grants accept only a one-way revocation'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS support_grants_guard_trg ON public.support_grants;
CREATE TRIGGER support_grants_guard_trg
  BEFORE UPDATE OR DELETE ON public.support_grants
  FOR EACH ROW EXECUTE FUNCTION public.support_grants_guard();

ALTER TABLE public.support_grants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_grants_deny_direct ON public.support_grants;
CREATE POLICY support_grants_deny_direct ON public.support_grants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.support_grants FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.support_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL,
  plan_body text NOT NULL CHECK (length(btrim(plan_body)) BETWEEN 1 AND 4000),
  recorded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT support_plans_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS support_plans_student_idx
  ON public.support_plans (tenant_id, student_id, recorded_at);

CREATE INDEX IF NOT EXISTS support_plans_recorded_by_fk_idx
  ON public.support_plans (recorded_by);

CREATE OR REPLACE FUNCTION public.support_plans_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'support_plans rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS support_plans_append_only_guard ON public.support_plans;
CREATE TRIGGER support_plans_append_only_guard
  BEFORE UPDATE OR DELETE ON public.support_plans
  FOR EACH ROW EXECUTE FUNCTION public.support_plans_append_only();

ALTER TABLE public.support_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_plans_deny_direct ON public.support_plans;
CREATE POLICY support_plans_deny_direct ON public.support_plans
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.support_plans FROM anon, authenticated;

COMMIT;

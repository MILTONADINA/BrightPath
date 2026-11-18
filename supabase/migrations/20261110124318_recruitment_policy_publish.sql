-- BPA-RECRUITMENT (features/feature-32-recruitment.md FR-007, FR-008, FR-015).
--
-- recruitment_policy_versions becomes a staff-written draft -> publish record.
-- The approved job, employment and outreach policy is a school value (LB-07):
-- there is still NO seeded row and NO default. A version is created as a
-- `draft`, then published once; a published version is immutable (no update, no
-- delete) and the next change is a new version. Publication of a requisition is
-- refused until a published version exists.
--
-- `required_application_fields` is the school's declared minimum application
-- fields; the factual completeness screen reads it and nothing else (FR-015).
-- recruitment_policy_intents is the durable idempotency record for both
-- mutations, bound to an operation and a semantic digest.

ALTER TABLE public.recruitment_policy_versions
  ALTER COLUMN approved_at DROP NOT NULL;

ALTER TABLE public.recruitment_policy_versions
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS required_application_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS created_by_user_id uuid;

ALTER TABLE public.recruitment_policy_versions
  DROP CONSTRAINT IF EXISTS recruitment_policy_versions_status_check;
ALTER TABLE public.recruitment_policy_versions
  ADD CONSTRAINT recruitment_policy_versions_status_check
  CHECK (status IN ('draft', 'published'));

ALTER TABLE public.recruitment_policy_versions
  DROP CONSTRAINT IF EXISTS recruitment_policy_versions_fields_array;
ALTER TABLE public.recruitment_policy_versions
  ADD CONSTRAINT recruitment_policy_versions_fields_array
  CHECK (jsonb_typeof(required_application_fields) = 'array');

-- A published version is attributable and dated; a draft has neither yet.
ALTER TABLE public.recruitment_policy_versions
  DROP CONSTRAINT IF EXISTS recruitment_policy_versions_published_attributable;
ALTER TABLE public.recruitment_policy_versions
  ADD CONSTRAINT recruitment_policy_versions_published_attributable
  CHECK (status = 'draft' OR (approved_at IS NOT NULL AND approved_by_user_id IS NOT NULL));

CREATE OR REPLACE FUNCTION public.recruitment_policy_versions_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'published' THEN
    RAISE EXCEPTION 'a published recruitment policy version is immutable'
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS recruitment_policy_versions_immutable_update ON public.recruitment_policy_versions;
CREATE TRIGGER recruitment_policy_versions_immutable_update
  BEFORE UPDATE ON public.recruitment_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.recruitment_policy_versions_immutable();

DROP TRIGGER IF EXISTS recruitment_policy_versions_immutable_delete ON public.recruitment_policy_versions;
CREATE TRIGGER recruitment_policy_versions_immutable_delete
  BEFORE DELETE ON public.recruitment_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.recruitment_policy_versions_immutable();

CREATE TABLE IF NOT EXISTS public.recruitment_policy_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('policy.draft', 'policy.publish')),
  digest text NOT NULL CHECK (length(digest) = 64),
  policy_id uuid NOT NULL,
  actor_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_policy_intents_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_policy_intents_policy_scope FOREIGN KEY (tenant_id, organization_id, policy_id)
    REFERENCES public.recruitment_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.recruitment_policy_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_policy_intents_select_tenant" ON public.recruitment_policy_intents;
CREATE POLICY "recruitment_policy_intents_select_tenant" ON public.recruitment_policy_intents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_policy_intents_insert_tenant" ON public.recruitment_policy_intents;
CREATE POLICY "recruitment_policy_intents_insert_tenant" ON public.recruitment_policy_intents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

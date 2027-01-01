-- Feature 43 (J097): a school's leave policy is drafted by one person and published by
-- another, with typed values per kind of leave, and each leave write stores its intent.
--
-- Review declarations (gate 73):
-- Restore path: forward recovery. Reversal is a new migration that drops the tables
--   leave_intents, leave_policy_draft_kinds and leave_policy_drafts and the column
--   leave_policy_versions.draft_revision. Drafts and intents written since apply are lost,
--   so export them first.
-- End of review declarations.
BEGIN;

ALTER TABLE public.leave_policy_versions ADD COLUMN draft_revision INTEGER;

CREATE TABLE public.leave_policy_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  effective_from DATE NOT NULL,
  drafted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT leave_policy_drafts_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT leave_policy_drafts_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT leave_policy_drafts_revision_key UNIQUE (tenant_id, organization_id, revision),
  CONSTRAINT leave_policy_drafts_scope_key UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE public.leave_policy_draft_kinds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  draft_id UUID NOT NULL,
  code TEXT NOT NULL,
  category TEXT NOT NULL,
  days_per_year NUMERIC(6, 2) NOT NULL CHECK (days_per_year >= 0),
  notice_days INTEGER NOT NULL CHECK (notice_days BETWEEN 0 AND 365),
  half_days_allowed BOOLEAN NOT NULL,
  CONSTRAINT leave_policy_draft_kinds_draft_fkey
    FOREIGN KEY (tenant_id, organization_id, draft_id)
    REFERENCES public.leave_policy_drafts(tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT leave_policy_draft_kinds_code_key UNIQUE (draft_id, code)
);

CREATE TABLE public.leave_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  actor_user_id UUID NOT NULL,
  intent_id UUID NOT NULL,
  act TEXT NOT NULL,
  request_digest TEXT NOT NULL,
  subject_id UUID,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT leave_intents_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT leave_intents_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT leave_intents_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX leave_intents_subject_idx
  ON public.leave_intents (tenant_id, organization_id, subject_id);

ALTER TABLE public.leave_policy_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_policy_draft_kinds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_intents ENABLE ROW LEVEL SECURITY;

CREATE POLICY leave_policy_drafts_deny_direct ON public.leave_policy_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY leave_policy_draft_kinds_deny_direct ON public.leave_policy_draft_kinds
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY leave_intents_deny_direct ON public.leave_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.leave_policy_drafts FROM anon, authenticated;
REVOKE ALL ON public.leave_policy_draft_kinds FROM anon, authenticated;
REVOKE ALL ON public.leave_intents FROM anon, authenticated;
-- Append-only for the backend role: a draft or an intent is never rewritten.
REVOKE UPDATE, DELETE ON public.leave_policy_drafts FROM service_role;
REVOKE UPDATE, DELETE ON public.leave_policy_draft_kinds FROM service_role;
REVOKE UPDATE, DELETE ON public.leave_intents FROM service_role;

CREATE TRIGGER leave_policy_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.leave_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();
CREATE TRIGGER leave_policy_draft_kinds_append_only
  BEFORE UPDATE OR DELETE ON public.leave_policy_draft_kinds
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();
CREATE TRIGGER leave_intents_append_only
  BEFORE UPDATE OR DELETE ON public.leave_intents
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

COMMIT;

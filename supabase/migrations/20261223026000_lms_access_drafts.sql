-- Feature 66 FR-009.c: the second person of an access decision is the signed-in
-- author of a stored draft. Additive only: no existing table, column or row is
-- touched. A draft may carry accommodation evidence and MUST NOT be projected
-- into ordinary LMS reads or audit.
-- Restore path: additive. Reversal is a new migration that drops the table
--   public.lms_access_drafts (its triggers go with it). Drafts written since
--   apply are lost by the removal, so export them first if they must be kept.
CREATE TABLE public.lms_access_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  version_no integer NOT NULL CHECK (version_no > 0),
  drafter_id uuid NOT NULL,
  content text NOT NULL CHECK (btrim(content) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_access_draft_intent_key UNIQUE (tenant_id, organization_id, operation_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id)
);

ALTER TABLE public.lms_access_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_access_drafts_deny_direct ON public.lms_access_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
GRANT SELECT, INSERT ON public.lms_access_drafts TO service_role;
CREATE TRIGGER lms_access_drafts_immutable BEFORE UPDATE OR DELETE ON public.lms_access_drafts
  FOR EACH ROW EXECUTE FUNCTION public.lms_access_decision_immutable();
CREATE TRIGGER lms_access_drafts_no_truncate BEFORE TRUNCATE ON public.lms_access_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_access_decision_immutable();

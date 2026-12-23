-- Feature 66 FR-003/004: the second person of an access decision is a stored draft.
-- Additive only: no existing table, row, grant or decision is changed.
-- Only a digest of the drafted request is kept, so a draft that is never approved
-- leaves no accommodation evidence behind in an append-only table.
-- Restore path: additive. Reversal is a new migration that drops the table
--   public.lms_access_decision_drafts (its triggers go with it). Drafts written
--   since apply are lost by the removal; decisions already made are not affected.
CREATE TABLE public.lms_access_decision_drafts (
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  drafter_id uuid NOT NULL,
  -- The version the drafted decision would take (row version, FR-004).
  version_no integer NOT NULL CHECK (version_no > 0),
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_access_draft_intent_key
    UNIQUE (tenant_id, organization_id, operation_id, intent_id, drafter_id),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id)
);

ALTER TABLE public.lms_access_decision_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_access_decision_drafts_deny_direct ON public.lms_access_decision_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_access_decision_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.lms_access_decision_drafts TO service_role;
CREATE TRIGGER lms_access_decision_drafts_immutable BEFORE UPDATE OR DELETE ON public.lms_access_decision_drafts
  FOR EACH ROW EXECUTE FUNCTION public.lms_access_decision_immutable();
CREATE TRIGGER lms_access_decision_drafts_no_truncate BEFORE TRUNCATE ON public.lms_access_decision_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_access_decision_immutable();

-- J165 (feature 22 FR-012 (f)): a school's own references for its progression
-- policies: a rule, a piece of evidence, a notice or an appeal route. A record is
-- added by a person who may draft a policy, is never edited or removed, and is
-- replaced only by adding another. It grants nothing and admits no operation.
-- Restore path: before use, drop the empty table; once a policy cites a
-- reference, forward repair only.
BEGIN;
CREATE TABLE public.progression_policy_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  reference_no integer NOT NULL CHECK (reference_no > 0),
  kind text NOT NULL CHECK (kind IN ('rule', 'evidence', 'notice', 'appeal')),
  code text NOT NULL CHECK (code ~ '^(rule|evidence|notice|appeal)_[0-9a-f]{20}$'),
  title text NOT NULL CHECK (title = btrim(title) AND char_length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (body = btrim(body) AND char_length(body) BETWEEN 1 AND 1000),
  added_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progression_policy_references_code_kind CHECK (split_part(code, '_', 1) = kind),
  CONSTRAINT progression_policy_references_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT progression_policy_references_code_key UNIQUE (code),
  CONSTRAINT progression_policy_references_no_key UNIQUE (tenant_id, organization_id, reference_no),
  CONSTRAINT progression_policy_references_intent_key UNIQUE (tenant_id, organization_id, intent_id)
);
ALTER TABLE public.progression_policy_references ENABLE ROW LEVEL SECURITY;
CREATE POLICY progression_policy_references_deny_direct ON public.progression_policy_references
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.progression_policy_references FROM anon, authenticated;
GRANT SELECT, INSERT ON public.progression_policy_references TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.progression_policy_references FROM service_role;
CREATE TRIGGER progression_policy_references_append_only BEFORE UPDATE OR DELETE
  ON public.progression_policy_references FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();
COMMIT;

-- Feature 21 P3-34. The decision is the existing FR-011 version fact;
-- its evidence_ref names this immutable proposal. No historical backfill.
BEGIN;
CREATE TABLE public.guardian_review_proposals (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  relationship_id uuid NOT NULL,
  expected_version integer NOT NULL CHECK (expected_version > 0),
  intent_id uuid NOT NULL,
  proposer uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('age_dispute','custody_dispute','account_restriction','withdrawal')),
  evidence varchar(240) NOT NULL CHECK (length(btrim(evidence)) > 0),
  proposed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id, organization_id, intent_id),
  UNIQUE (tenant_id, organization_id, relationship_id, expected_version),
  FOREIGN KEY (tenant_id, organization_id, relationship_id)
    REFERENCES public.learner_relationships (tenant_id, organization_id, id)
);
ALTER TABLE public.guardian_review_proposals ENABLE ROW LEVEL SECURITY;
CREATE POLICY guardian_review_deny_direct ON public.guardian_review_proposals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.guardian_review_proposals FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.guardian_review_proposals TO service_role;
CREATE TRIGGER guardian_review_append_only
  BEFORE UPDATE OR DELETE OR TRUNCATE ON public.guardian_review_proposals
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_learner_relationship_append_only_guard();
COMMIT;

-- J165: governed school progression policy publication. No policy values, grants,
-- catalogue entries, learner transitions or release admissions are seeded.
-- Restore path: forward repair only once approved history exists. Before use,
-- reversal may drop the empty intents table and added interval constraint/columns
-- and restore progression_policy_versions_guard from its original migration.
-- Existing overlapping approved history refuses this migration for owner review;
-- it is never silently shortened or relabelled.
BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE public.progression_policy_versions
  ADD COLUMN effective_to date,
  ADD COLUMN notice_ref text CHECK (char_length(notice_ref) BETWEEN 1 AND 200),
  ADD COLUMN appeal_ref text CHECK (char_length(appeal_ref) BETWEEN 1 AND 200),
  ADD CONSTRAINT progression_policy_interval_valid CHECK (effective_to IS NULL OR effective_to > effective_from),
  ADD CONSTRAINT progression_policy_intervals_disjoint EXCLUDE USING gist (
    tenant_id WITH =, organization_id WITH =,
    daterange(effective_from, effective_to, '[)') WITH &&
  ) WHERE (status IN ('approved', 'superseded'));

CREATE OR REPLACE FUNCTION public.progression_policy_versions_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'learner_membership.policy_immutable' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'draft' AND NEW.status IN ('draft', 'approved')
     AND NEW.id = OLD.id AND NEW.tenant_id = OLD.tenant_id
     AND NEW.organization_id = OLD.organization_id AND NEW.version = OLD.version THEN
    IF NEW.status = 'approved' AND (NEW.notice_ref IS NULL OR NEW.appeal_ref IS NULL) THEN
      RAISE EXCEPTION 'learner_membership.policy_terms_required' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  -- The sole permitted change to approved history closes its half-open interval
  -- at the replacement boundary. The rule, evidence and actor stay frozen.
  IF OLD.status = 'approved' AND NEW.status = 'superseded'
     AND NEW.effective_to IS NOT NULL AND NEW.effective_to > OLD.effective_from
     AND (OLD.effective_to IS NULL OR NEW.effective_to <= OLD.effective_to)
     AND (to_jsonb(NEW) - 'status' - 'effective_to') = (to_jsonb(OLD) - 'status' - 'effective_to') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'learner_membership.policy_immutable' USING ERRCODE = 'check_violation';
END;
$$;

CREATE TABLE public.progression_policy_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('draft', 'approve')),
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  result jsonb NOT NULL CHECK (jsonb_typeof(result) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progression_policy_intents_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT progression_policy_intents_scope_intent_key UNIQUE (tenant_id, organization_id, intent_id)
);
ALTER TABLE public.progression_policy_intents ENABLE ROW LEVEL SECURITY;
CREATE POLICY progression_policy_intents_deny_direct ON public.progression_policy_intents
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.progression_policy_intents FROM anon, authenticated;
GRANT SELECT, INSERT ON public.progression_policy_intents TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.progression_policy_intents FROM service_role;
CREATE TRIGGER progression_policy_intents_append_only BEFORE UPDATE OR DELETE
  ON public.progression_policy_intents FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();
COMMIT;

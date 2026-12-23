-- J165: record who drafted a progression policy version, so that approval can
-- refuse the drafter. Additive: one nullable column on a table that already has
-- row security, one check, and the guard freezes the column once written.
-- Rows drafted before this migration keep a null drafter; the application
-- refuses to approve them (the author is unknown) and they are redrafted.
-- Forward recovery: repair forward. Before any drafter is recorded, reversal may
-- drop progression_policy_drafter_not_approver and drafted_by and restore
-- progression_policy_versions_guard from 20261222105000.
BEGIN;
ALTER TABLE public.progression_policy_versions
  ADD COLUMN drafted_by uuid,
  ADD CONSTRAINT progression_policy_drafter_not_approver
    CHECK (drafted_by IS NULL OR approved_by IS DISTINCT FROM drafted_by);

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
     AND NEW.organization_id = OLD.organization_id AND NEW.version = OLD.version
     AND NEW.drafted_by IS NOT DISTINCT FROM OLD.drafted_by THEN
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
COMMIT;

-- PROVISIONAL J148 / feature 86. Review: tenant and school scoped, no client access or backfill.
-- SL-RULE (features/feature-85): the policy rule lifecycle. Additive only: no
-- existing row is rewritten or backfilled. Row security and the direct-access
-- denial of 20261110124406 stay in force.
-- Forward recovery: additive columns, a unique index and a guard; a wrong rule is
-- superseded by the next published version, never edited or deleted.
BEGIN;
ALTER TABLE public.tertiary_attendance_policy_rules
  ADD COLUMN drafted_by uuid,
  ADD COLUMN draft_intent_id uuid,
  ADD COLUMN draft_digest text,
  ADD COLUMN publish_intent_id uuid,
  ADD COLUMN publish_digest text,
  ADD COLUMN publish_reason text;
ALTER TABLE public.tertiary_attendance_policy_rules
  ADD CONSTRAINT tertiary_att_rules_draft_intent_key UNIQUE (tenant_id, draft_intent_id),
  ADD CONSTRAINT tertiary_att_rules_publish_intent_key UNIQUE (tenant_id, publish_intent_id);
-- The committed version key treats a NULL scope_ref as distinct; this one does not.
CREATE UNIQUE INDEX tertiary_att_rules_version_unscoped_key
  ON public.tertiary_attendance_policy_rules (tenant_id, organization_id, kind, version_no)
  WHERE scope_ref IS NULL AND draft_intent_id IS NOT NULL;

CREATE FUNCTION public.bp_tertiary_rule_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  publication text[] := ARRAY['status','approved_by','approved_at','effective_from',
    'effective_to','publish_intent_id','publish_reason','publish_digest'];
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'DRAFT' AND NEW.drafted_by IS NOT NULL
    AND NEW.draft_intent_id IS NOT NULL AND NEW.draft_digest IS NOT NULL
    AND NEW.approved_by IS NULL AND NEW.approved_at IS NULL
    AND NEW.publish_intent_id IS NULL AND NEW.publish_digest IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    -- A draft changes only by being published.
    IF OLD.status = 'DRAFT' AND NEW.status = 'APPROVED'
      AND OLD.drafted_by IS NOT NULL AND NEW.approved_by <> OLD.drafted_by
      AND NEW.effective_from IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.tertiary_attendance_policy_rules other
        WHERE other.tenant_id = OLD.tenant_id AND other.organization_id = OLD.organization_id
          AND other.kind = OLD.kind AND other.scope_ref IS NOT DISTINCT FROM OLD.scope_ref
          AND other.version_no > OLD.version_no)
      AND NEW.publish_intent_id IS NOT NULL AND NEW.publish_digest IS NOT NULL
      AND NEW.publish_reason IS NOT NULL AND length(btrim(NEW.publish_reason)) > 0
      AND pg_catalog.to_jsonb(NEW) - publication = pg_catalog.to_jsonb(OLD) - publication
    THEN
      RETURN NEW;
    END IF;
    -- A published version changes only by its window ending, or ending sooner.
    IF OLD.status = 'APPROVED' AND NEW.effective_to IS NOT NULL
      AND (OLD.effective_to IS NULL OR NEW.effective_to < OLD.effective_to)
      AND pg_catalog.to_jsonb(NEW) - 'effective_to' = pg_catalog.to_jsonb(OLD) - 'effective_to'
    THEN
      RETURN NEW;
    END IF;
  END IF;
  RAISE EXCEPTION 'tertiary_attendance.rule_append_only' USING ERRCODE = 'check_violation';
END;
$$;
CREATE TRIGGER tertiary_att_rules_append_only
  BEFORE INSERT OR UPDATE OR DELETE ON public.tertiary_attendance_policy_rules
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_rule_guard();
CREATE TRIGGER tertiary_att_rules_no_truncate
  BEFORE TRUNCATE ON public.tertiary_attendance_policy_rules
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_rule_guard();
COMMIT;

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
  ADD COLUMN publish_reason text;
-- NOT VALID: enforced for every new row; an earlier row is left as it is.
ALTER TABLE public.tertiary_attendance_policy_rules
  ADD CONSTRAINT tertiary_att_rules_drafted CHECK (
    drafted_by IS NOT NULL AND draft_intent_id IS NOT NULL AND draft_digest IS NOT NULL) NOT VALID;
ALTER TABLE public.tertiary_attendance_policy_rules
  ADD CONSTRAINT tertiary_att_rules_two_people CHECK (
    approved_by IS NULL OR approved_by <> drafted_by) NOT VALID;
ALTER TABLE public.tertiary_attendance_policy_rules
  ADD CONSTRAINT tertiary_att_rules_draft_intent_key UNIQUE (tenant_id, draft_intent_id),
  ADD CONSTRAINT tertiary_att_rules_publish_intent_key UNIQUE (tenant_id, publish_intent_id);
-- The committed version key treats a NULL scope_ref as distinct; this one does not.
CREATE UNIQUE INDEX tertiary_att_rules_version_unscoped_key
  ON public.tertiary_attendance_policy_rules (tenant_id, organization_id, kind, version_no)
  WHERE scope_ref IS NULL;

CREATE OR REPLACE FUNCTION public.bp_tertiary_rule_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  publication text[] := ARRAY['status','approved_by','approved_at','effective_from',
    'effective_to','publish_intent_id','publish_reason'];
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- A draft changes only by being published.
    IF OLD.status = 'DRAFT' AND NEW.status = 'APPROVED'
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
DROP TRIGGER IF EXISTS tertiary_att_rules_append_only ON public.tertiary_attendance_policy_rules;
CREATE TRIGGER tertiary_att_rules_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_attendance_policy_rules
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_rule_guard();
DROP TRIGGER IF EXISTS tertiary_att_rules_no_truncate ON public.tertiary_attendance_policy_rules;
CREATE TRIGGER tertiary_att_rules_no_truncate
  BEFORE TRUNCATE ON public.tertiary_attendance_policy_rules
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_rule_guard();
COMMIT;

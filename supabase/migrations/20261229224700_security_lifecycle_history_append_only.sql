-- Feature 33 FR-023: governed security records and the audit receipts their
-- replay trusts are append-only. Adds functions and triggers only; no table,
-- column or row is changed. Review declarations and restore notes are owned by
-- the migration owner lane.
BEGIN;

-- A row may only disappear together with its tenant or school (FK cascade).
CREATE FUNCTION public.security_lifecycle_history_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id)
       OR NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = OLD.organization_id) THEN
      RETURN OLD;
    END IF;
  END IF;
  RAISE EXCEPTION 'security lifecycle history is append only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER facility_work_order_types_append_only BEFORE UPDATE OR DELETE ON public.facility_work_order_types
FOR EACH ROW EXECUTE FUNCTION public.security_lifecycle_history_guard();
CREATE TRIGGER facility_work_order_types_no_truncate BEFORE TRUNCATE ON public.facility_work_order_types
FOR EACH STATEMENT EXECUTE FUNCTION public.security_lifecycle_history_guard();
CREATE TRIGGER facility_safety_decisions_append_only BEFORE UPDATE OR DELETE ON public.facility_work_order_safety_decisions
FOR EACH ROW EXECUTE FUNCTION public.security_lifecycle_history_guard();
CREATE TRIGGER facility_safety_decisions_no_truncate BEFORE TRUNCATE ON public.facility_work_order_safety_decisions
FOR EACH STATEMENT EXECUTE FUNCTION public.security_lifecycle_history_guard();
CREATE TRIGGER security_round_assignments_append_only BEFORE UPDATE OR DELETE ON public.security_round_assignments
FOR EACH ROW EXECUTE FUNCTION public.security_lifecycle_history_guard();
CREATE TRIGGER security_round_assignments_no_truncate BEFORE TRUNCATE ON public.security_round_assignments
FOR EACH STATEMENT EXECUTE FUNCTION public.security_lifecycle_history_guard();

-- Unchained audit receipts of the lifecycle writers (the existing audit_logs
-- guard protects chained facts only). Same purge and tenant exceptions, plus
-- the user_id ON DELETE SET NULL of an account that no longer exists.
CREATE FUNCTION public.security_lifecycle_receipt_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF coalesce(current_setting('brightpath.audit_purge', true), '') = 'on'
       OR NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
      RETURN OLD;
    END IF;
  ELSIF NEW.user_id IS NULL AND OLD.user_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = OLD.user_id)
        AND to_jsonb(NEW) - 'user_id' - 'updated_at' = to_jsonb(OLD) - 'user_id' - 'updated_at' THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'security lifecycle audit receipts are append only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER security_lifecycle_receipts_append_only BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW
WHEN (OLD.action IN (
  'facility.workorder_type.publish',
  'facility.workorder.safety.record',
  'security.round.assignment.issue',
  'security.round.assignment.revoke'
))
EXECUTE FUNCTION public.security_lifecycle_receipt_guard();

COMMIT;

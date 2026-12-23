-- School/institution nomination specialization of the ONE access_grants store.
-- Decision 2026-12-22: an administrator names another person; no self-naming.
-- No role catalogue, release admission, existing row or client privilege changes.
-- Existing tenant_id, leaf scope, RLS deny-direct and history guards are reused.
-- Forward recovery: disable the new caller binding, retain grant/event/revocation
-- history, and repair through a later additive migration; do not rewrite grants.
BEGIN;

CREATE FUNCTION public.is_school_approver_nomination(operations text[])
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM unnest(operations) operation
    WHERE strpos(operation, 'school.named_approver.') = 1)
$$;
REVOKE ALL ON FUNCTION public.is_school_approver_nomination(text[]) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.guard_school_approver_nomination()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND public.is_school_approver_nomination(OLD.operations) THEN
    RAISE EXCEPTION 'school approver nominations are append-only' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NOT public.is_school_approver_nomination(NEW.operations) THEN RETURN NEW; END IF;
  IF TG_OP <> 'INSERT' OR NEW.scope_kind <> 'SCHOOL' OR NEW.tenant_id IS NULL
     OR NEW.organization_id IS NULL OR NEW.role IS NOT NULL OR NEW.delegable
     OR cardinality(NEW.operations) <> 1 OR NEW.mfa_condition <> 'NONE'
     OR NEW.status <> 'ACTIVE' OR NEW.principal_id = NEW.granted_by
     OR NEW.effective_to IS NULL OR NEW.effective_to <= NEW.effective_from
     OR cardinality(NEW.purposes) <> 0 OR cardinality(NEW.forbidden_purposes) <> 0 THEN
    RAISE EXCEPTION 'invalid school approver nomination' USING ERRCODE = '23514';
  END IF;
  IF NEW.parent_grant_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.access_grants parent
    JOIN public.access_grant_revocations r ON r.grant_id = parent.id
      AND r.tenant_id = NEW.tenant_id AND r.organization_id = NEW.organization_id
    WHERE parent.id = NEW.parent_grant_id AND parent.tenant_id = NEW.tenant_id
      AND parent.organization_id = NEW.organization_id AND parent.scope_kind = 'SCHOOL'
      AND parent.principal_id = NEW.principal_id AND parent.operations = NEW.operations
  ) THEN
    RAISE EXCEPTION 'approver correction requires its same-scope revoked predecessor' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER school_approver_nomination_guard
BEFORE INSERT OR UPDATE OR DELETE ON public.access_grants
FOR EACH ROW EXECUTE FUNCTION public.guard_school_approver_nomination();
REVOKE ALL ON FUNCTION public.guard_school_approver_nomination() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.check_school_approver_history()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE g public.access_grants; event_kind text; event_actor uuid; event_time timestamptz;
BEGIN
  IF TG_TABLE_NAME = 'access_grants' THEN
    g := NEW; event_kind := 'ISSUED'; event_actor := NEW.granted_by;
    event_time := NEW.effective_from;
  ELSE
    SELECT * INTO g FROM public.access_grants WHERE id = NEW.grant_id
      AND tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'approver history scope mismatch' USING ERRCODE = '23514';
    END IF;
    event_kind := 'REVOKED'; event_actor := NEW.revoked_by;
    event_time := NEW.revoked_at;
    IF public.is_school_approver_nomination(g.operations) THEN
      IF NEW.reason IS NULL OR length(btrim(NEW.reason)) = 0 THEN
        RAISE EXCEPTION 'approver revocation reason required' USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;
  IF NOT public.is_school_approver_nomination(g.operations) THEN RETURN NULL; END IF;
  IF event_actor = g.principal_id OR NOT EXISTS (
    SELECT 1 FROM public.access_grant_events e WHERE e.grant_id = g.id
      AND e.tenant_id = g.tenant_id AND e.organization_id = g.organization_id
      AND e.kind = event_kind AND e.actor_id = event_actor
      AND e.effective_at = event_time
      AND e.intent_id = NEW.intent_id AND e.request_digest = NEW.request_digest
      AND length(btrim(e.reason)) > 0
  ) THEN
    RAISE EXCEPTION 'approver history requires distinct actor and reasoned same-scope event' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER school_approver_issue_history
AFTER INSERT ON public.access_grants DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.check_school_approver_history();
CREATE CONSTRAINT TRIGGER school_approver_revoke_history
AFTER INSERT ON public.access_grant_revocations DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.check_school_approver_history();
REVOKE ALL ON FUNCTION public.check_school_approver_history() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_school_approver_nomination(text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.guard_school_approver_nomination() TO service_role;
GRANT EXECUTE ON FUNCTION public.check_school_approver_history() TO service_role;

ALTER TABLE public.access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_grant_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_grant_revocations ENABLE ROW LEVEL SECURITY;
COMMIT;

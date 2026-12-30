-- Conduct J141/J142 (feature 60 FR-022): the event guard admits only the school's
-- live named-approver grant (feature 30) for the step's family. It replaces the
-- conduct.<kind> mandate predicate of 20261229211000, which no writer could issue.
-- Function replacement only: no table, row, privilege, policy or trigger changes,
-- so the existing row security and append-only guards stay as they are.
-- Forward recovery: disable the six ceremonies and repair through a later additive
-- migration; keep every grant, event and audit row. Never rewrite history.
BEGIN;

CREATE OR REPLACE FUNCTION public.conduct_authority_event_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  target_principal uuid;
  target_purpose text;
  target_version integer;
  approver_operation text;
BEGIN
  IF NEW.purpose_grant_id IS NOT NULL THEN
    SELECT principal_id, partition, version INTO target_principal, target_purpose, target_version
      FROM public.conduct_purpose_grants WHERE id = NEW.purpose_grant_id
        AND tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id;
  ELSE
    SELECT user_id, capability, version INTO target_principal, target_purpose, target_version
      FROM public.conduct_safety_assignments WHERE id = NEW.assignment_id
        AND tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id;
    IF (target_purpose = 'conduct_safety_authority' AND NEW.kind NOT LIKE 'safety.%')
      OR (target_purpose = 'conduct_retention_operator' AND NEW.kind NOT LIKE 'retention.%') THEN
      RAISE EXCEPTION 'conduct capabilities stay separate' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF target_principal IS NULL OR NEW.actor_id = target_principal OR NEW.to_version <> target_version THEN
    RAISE EXCEPTION 'conduct no-self or event version violation' USING ERRCODE = '23514';
  END IF;
  approver_operation := 'school.named_approver.' || CASE split_part(NEW.kind, '.', 1)
    WHEN 'purpose' THEN 'conduct.purpose_grants'
    WHEN 'safety' THEN 'conduct.safety_appointments'
    WHEN 'retention' THEN 'conduct.retention_appointments'
  END;
  IF NOT EXISTS (
    SELECT 1 FROM public.access_grants g
      WHERE g.id = NEW.authority_grant_id AND g.tenant_id = NEW.tenant_id
        AND g.organization_id = NEW.organization_id AND g.principal_id = NEW.actor_id
        AND g.scope_kind = 'SCHOOL' AND g.role IS NULL AND g.status = 'ACTIVE'
        AND NOT g.delegable AND g.version = NEW.authority_version
        AND g.granted_by <> g.principal_id
        AND g.operations = ARRAY[approver_operation]
        AND g.effective_from <= clock_timestamp()
        AND (g.effective_to IS NULL OR g.effective_to > clock_timestamp())
        AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
          WHERE r.tenant_id = NEW.tenant_id AND r.organization_id = NEW.organization_id AND r.grant_id = g.id)
  ) THEN
    RAISE EXCEPTION 'conduct school-named approver required' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;

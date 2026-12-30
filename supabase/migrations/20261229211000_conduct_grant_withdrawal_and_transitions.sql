-- Conduct J141/J142: immutable purpose withdrawal and versioned appointments.
-- No authority is seeded; no role, catalogue entry or release admission changes.
-- Forward recovery: disable the new ceremonies; retain all history and repair by
-- a reviewed additive migration. Never delete withdrawals or replay old grants.
-- Existing grants/assignments retain nullable legacy provenance, not invented policy.
BEGIN;

ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_conduct_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.conduct_purpose_grants
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN renewed_from_id uuid,
  ADD COLUMN policy_version_id uuid,
  ADD COLUMN authority_grant_id uuid,
  ADD CONSTRAINT conduct_purpose_grants_scope_key UNIQUE (id, tenant_id, organization_id),
  ADD CONSTRAINT conduct_purpose_grants_renewed_from_key UNIQUE (renewed_from_id),
  ADD CONSTRAINT conduct_purpose_grants_renewal_fk FOREIGN KEY (renewed_from_id, tenant_id, organization_id)
    REFERENCES public.conduct_purpose_grants(id, tenant_id, organization_id),
  ADD CONSTRAINT conduct_purpose_grants_policy_fk FOREIGN KEY (policy_version_id, tenant_id, organization_id)
    REFERENCES public.conduct_policy_versions(id, tenant_id, organization_id),
  ADD CONSTRAINT conduct_purpose_grants_authority_fk FOREIGN KEY (authority_grant_id, tenant_id, organization_id)
    REFERENCES public.access_grants(id, tenant_id, organization_id),
  ADD CONSTRAINT conduct_purpose_grants_no_self CHECK (principal_id <> granted_by) NOT VALID;

CREATE TABLE public.conduct_purpose_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  grant_id uuid NOT NULL CONSTRAINT conduct_purpose_withdrawals_grant_key UNIQUE,
  withdrawn_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (grant_id, tenant_id, organization_id)
    REFERENCES public.conduct_purpose_grants(id, tenant_id, organization_id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id)
);
CREATE INDEX conduct_purpose_withdrawals_scope_idx
  ON public.conduct_purpose_withdrawals(tenant_id, organization_id);

ALTER TABLE public.conduct_safety_assignments
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN policy_version_id uuid,
  ADD COLUMN authority_grant_id uuid,
  ADD CONSTRAINT conduct_safety_assignments_scope_key UNIQUE (id, tenant_id, organization_id),
  ADD CONSTRAINT conduct_safety_assignments_policy_fk FOREIGN KEY (policy_version_id, tenant_id, organization_id)
    REFERENCES public.conduct_policy_versions(id, tenant_id, organization_id),
  ADD CONSTRAINT conduct_safety_assignments_authority_fk FOREIGN KEY (authority_grant_id, tenant_id, organization_id)
    REFERENCES public.access_grants(id, tenant_id, organization_id);

CREATE TABLE public.conduct_authority_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  kind text NOT NULL CHECK (kind IN ('purpose.issue','purpose.renew','purpose.withdraw',
    'safety.appoint','safety.revoke','safety.reinstate','retention.appoint','retention.revoke','retention.reinstate')),
  purpose_grant_id uuid,
  assignment_id uuid,
  from_version integer NOT NULL CHECK (from_version >= 0),
  to_version integer NOT NULL CHECK (to_version > 0),
  actor_id uuid NOT NULL,
  authority_grant_id uuid NOT NULL,
  authority_version integer NOT NULL CHECK (authority_version > 0),
  policy_version_id uuid NOT NULL,
  reason_code text NOT NULL CHECK (reason_code ~ '^[a-z0-9_]+$'),
  audit_log_id uuid NOT NULL CONSTRAINT conduct_authority_events_audit_key UNIQUE REFERENCES public.audit_logs(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_authority_events_intent_key UNIQUE (tenant_id, intent_id),
  CHECK ((kind LIKE 'purpose.%' AND purpose_grant_id IS NOT NULL AND assignment_id IS NULL)
    OR (kind NOT LIKE 'purpose.%' AND purpose_grant_id IS NULL AND assignment_id IS NOT NULL)),
  CHECK ((kind = 'purpose.withdraw' AND to_version = from_version)
    OR (kind <> 'purpose.withdraw' AND to_version = from_version + 1)),
  FOREIGN KEY (purpose_grant_id, tenant_id, organization_id)
    REFERENCES public.conduct_purpose_grants(id, tenant_id, organization_id),
  FOREIGN KEY (assignment_id, tenant_id, organization_id)
    REFERENCES public.conduct_safety_assignments(id, tenant_id, organization_id),
  FOREIGN KEY (policy_version_id, tenant_id, organization_id)
    REFERENCES public.conduct_policy_versions(id, tenant_id, organization_id),
  FOREIGN KEY (authority_grant_id, tenant_id, organization_id) REFERENCES public.access_grants(id, tenant_id, organization_id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id)
);
CREATE UNIQUE INDEX conduct_authority_events_assignment_version_key
  ON public.conduct_authority_events(tenant_id, organization_id, assignment_id, to_version)
  WHERE assignment_id IS NOT NULL;
CREATE UNIQUE INDEX conduct_authority_events_purpose_kind_key
  ON public.conduct_authority_events(tenant_id, organization_id, purpose_grant_id, kind)
  WHERE purpose_grant_id IS NOT NULL;
CREATE INDEX conduct_authority_events_purpose_idx
  ON public.conduct_authority_events(tenant_id, organization_id, purpose_grant_id);
CREATE INDEX conduct_authority_events_assignment_idx
  ON public.conduct_authority_events(tenant_id, organization_id, assignment_id);

-- Each event binds the exact independently named mandate, its version, school,
-- operation and policy/target purpose. Roles cannot stand in for that mandate.
CREATE FUNCTION public.conduct_authority_event_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  target_principal uuid;
  target_purpose text;
  target_version integer;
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
  IF NOT EXISTS (
    SELECT 1 FROM public.access_grants g
      WHERE g.id = NEW.authority_grant_id AND g.tenant_id = NEW.tenant_id
        AND g.organization_id = NEW.organization_id AND g.principal_id = NEW.actor_id
        AND g.scope_kind = 'SCHOOL' AND g.role IS NULL AND g.status = 'ACTIVE'
        AND g.version = NEW.authority_version AND g.granted_by <> g.principal_id
        AND g.operations @> ARRAY['conduct.' || NEW.kind]
        AND g.purposes @> ARRAY['conduct:' || NEW.policy_version_id::text || ':' || target_purpose]
        AND NOT (g.forbidden_purposes @> ARRAY['conduct:' || NEW.policy_version_id::text || ':' || target_purpose])
        AND g.effective_from <= now() AND (g.effective_to IS NULL OR g.effective_to > now())
        AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
          WHERE r.tenant_id = NEW.tenant_id AND r.organization_id = NEW.organization_id AND r.grant_id = g.id)
  ) THEN
    RAISE EXCEPTION 'conduct school-named mandate required' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER conduct_authority_event_guard BEFORE INSERT ON public.conduct_authority_events
  FOR EACH ROW EXECUTE FUNCTION public.conduct_authority_event_guard();

-- The live projection can only move one version and change revocation state.
CREATE FUNCTION public.conduct_assignment_transition_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'conduct assignments cannot be deleted' USING ERRCODE = '23514';
  END IF;
  IF NEW.policy_version_id IS NULL OR NEW.authority_grant_id IS NULL
    OR (NEW.granted_by IS NULL AND (TG_OP = 'INSERT' OR NEW.revoked_at IS NULL)) THEN
    RAISE EXCEPTION 'conduct appointment provenance required' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.version <> 1 OR NEW.revoked_at IS NOT NULL OR NEW.granted_by = NEW.user_id THEN
      RAISE EXCEPTION 'invalid initial conduct appointment' USING ERRCODE = '23514';
    END IF;
  ELSE
    IF (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.user_id, NEW.capability)
      IS DISTINCT FROM (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.user_id, OLD.capability)
      OR NEW.version <> OLD.version + 1
      OR (NEW.revoked_at IS NULL) = (OLD.revoked_at IS NULL)
      OR (NEW.revoked_at IS NULL AND NEW.granted_by = NEW.user_id) THEN
      RAISE EXCEPTION 'invalid conduct version or state transition' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER conduct_assignment_transition_guard BEFORE INSERT OR UPDATE OR DELETE
  ON public.conduct_safety_assignments FOR EACH ROW EXECUTE FUNCTION public.conduct_assignment_transition_guard();

CREATE FUNCTION public.conduct_authority_history_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  RAISE EXCEPTION 'conduct authority history is append-only' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER conduct_purpose_withdrawals_immutable BEFORE UPDATE OR DELETE
  ON public.conduct_purpose_withdrawals FOR EACH ROW EXECUTE FUNCTION public.conduct_authority_history_guard();
CREATE TRIGGER conduct_authority_events_immutable BEFORE UPDATE OR DELETE
  ON public.conduct_authority_events FOR EACH ROW EXECUTE FUNCTION public.conduct_authority_history_guard();
CREATE TRIGGER conduct_purpose_withdrawals_no_truncate BEFORE TRUNCATE
  ON public.conduct_purpose_withdrawals FOR EACH STATEMENT EXECUTE FUNCTION public.conduct_authority_history_guard();
CREATE TRIGGER conduct_authority_events_no_truncate BEFORE TRUNCATE
  ON public.conduct_authority_events FOR EACH STATEMENT EXECUTE FUNCTION public.conduct_authority_history_guard();
CREATE TRIGGER conduct_safety_assignments_no_truncate BEFORE TRUNCATE
  ON public.conduct_safety_assignments FOR EACH STATEMENT EXECUTE FUNCTION public.conduct_authority_history_guard();
CREATE TRIGGER conduct_purpose_grants_no_truncate BEFORE TRUNCATE
  ON public.conduct_purpose_grants FOR EACH STATEMENT EXECUTE FUNCTION public.conduct_authority_history_guard();

-- Deferred: the event and its scoped audit fact must exist when each write commits.
CREATE FUNCTION public.conduct_authority_write_receipt_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE receipt public.conduct_authority_events;
BEGIN
  IF TG_TABLE_NAME = 'conduct_purpose_grants' THEN
    SELECT * INTO receipt FROM public.conduct_authority_events
      WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
        AND purpose_grant_id = NEW.id AND kind IN ('purpose.issue','purpose.renew');
  ELSIF TG_TABLE_NAME = 'conduct_purpose_withdrawals' THEN
    SELECT * INTO receipt FROM public.conduct_authority_events
      WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
        AND purpose_grant_id = NEW.grant_id AND kind = 'purpose.withdraw';
  ELSE
    SELECT * INTO receipt FROM public.conduct_authority_events
      WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
        AND assignment_id = NEW.id AND to_version = NEW.version
        AND ((NEW.revoked_at IS NOT NULL AND kind IN ('safety.revoke','retention.revoke'))
          OR (NEW.revoked_at IS NULL AND kind IN ('safety.appoint','safety.reinstate','retention.appoint','retention.reinstate')));
  END IF;
  IF receipt.id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.audit_logs WHERE id = receipt.audit_log_id
      AND tenant_id = NEW.tenant_id AND school_id = NEW.organization_id
      AND user_id = receipt.actor_id AND resource_id = COALESCE(receipt.purpose_grant_id, receipt.assignment_id)
      AND action = 'conduct.' || receipt.kind AND status = 'success'
  ) THEN
    RAISE EXCEPTION 'conduct authority event and scoped audit required' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER conduct_purpose_grants_receipt AFTER INSERT ON public.conduct_purpose_grants
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.conduct_authority_write_receipt_guard();
CREATE CONSTRAINT TRIGGER conduct_purpose_withdrawals_receipt AFTER INSERT ON public.conduct_purpose_withdrawals
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.conduct_authority_write_receipt_guard();
CREATE CONSTRAINT TRIGGER conduct_safety_assignments_receipt AFTER INSERT OR UPDATE ON public.conduct_safety_assignments
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.conduct_authority_write_receipt_guard();

ALTER TABLE public.conduct_purpose_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conduct_authority_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY conduct_purpose_withdrawals_deny_direct ON public.conduct_purpose_withdrawals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY conduct_authority_events_deny_direct ON public.conduct_authority_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.conduct_purpose_withdrawals, public.conduct_authority_events FROM anon, authenticated;
GRANT SELECT, INSERT ON public.conduct_purpose_withdrawals, public.conduct_authority_events TO service_role;
COMMIT;

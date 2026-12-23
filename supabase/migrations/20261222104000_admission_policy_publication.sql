-- J118/J119/J120: school-signed publications, no defaults or release admission.
-- Existing versions remain byte-for-byte historical facts: nullable provenance
-- means pre-publication history, never an authority to insert unsigned new rows.
-- Restore: forward recovery only; retain all published versions and their audit
-- facts. A rollback must disable callers before replacing these INSERT guards;
-- do not drop provenance, renumber slots, or rewrite an issued offer's dates.
BEGIN;
ALTER TABLE public.admission_policy_versions
  ADD COLUMN signed_by uuid, ADD COLUMN grant_id uuid,
  ADD COLUMN signoff_ref varchar(240), ADD COLUMN intent_id varchar(120),
  ADD CONSTRAINT admission_policy_publication_intent_key UNIQUE (tenant_id, organization_id, intent_id);
ALTER TABLE public.admission_expiry_policy_versions
  ADD COLUMN signed_by uuid, ADD COLUMN grant_id uuid,
  ADD COLUMN signoff_ref varchar(240), ADD COLUMN intent_id varchar(120),
  ADD CONSTRAINT admission_expiry_publication_intent_key UNIQUE (tenant_id, organization_id, intent_id);
ALTER TABLE public.admission_capacity_versions
  ADD COLUMN signed_by uuid, ADD COLUMN grant_id uuid,
  ADD COLUMN signoff_ref varchar(240), ADD COLUMN intent_id varchar(120),
  ADD CONSTRAINT admission_capacity_publication_intent_key UNIQUE (tenant_id, organization_id, intent_id);

-- The existing grant platform owns appointment, ceiling and no-self issuance.
-- Only the school's own named-approver nomination for the matching family
-- (feature 30 FR-020..FR-028), with its independent ISSUED fact, is consumable
-- here. No role expansion, capability grant, tenant-wide or platform authority.
CREATE FUNCTION public.admission_publication_insert_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  operation text;
  current_version integer;
  occupied integer;
  highest_slot integer;
BEGIN
  PERFORM id FROM public.organizations
    WHERE tenant_id = NEW.tenant_id AND id = NEW.organization_id
      AND type = 'school' AND is_active IS NOT FALSE AND archived_at IS NULL
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'admission publication school not found'; END IF;
  IF NEW.signed_by IS NULL OR NEW.grant_id IS NULL OR NEW.signoff_ref IS NULL
      OR length(btrim(NEW.signoff_ref)) = 0 OR NEW.intent_id IS NULL
      OR length(btrim(NEW.intent_id)) = 0 THEN
    RAISE EXCEPTION 'admission publication requires signed provenance';
  END IF;
  IF TG_TABLE_NAME = 'admission_policy_versions' THEN
    IF length(btrim(NEW.deadline_policy_ref)) = 0 THEN
      RAISE EXCEPTION 'admission deadline policy reference required';
    END IF;
    operation := CASE NEW.policy_kind
      WHEN 'EVIDENCE_CRITERIA' THEN 'school.named_approver.admissions.evidence_criteria'
      WHEN 'OFFER_TERMS' THEN 'school.named_approver.admissions.offer_terms' END;
    IF operation IS NULL THEN RAISE EXCEPTION 'unknown admission publication kind'; END IF;
    IF NEW.policy_kind = 'EVIDENCE_CRITERIA' AND
      (cardinality(NEW.allowed_evidence_purposes) NOT BETWEEN 1 AND 100
       OR NEW.terms_version IS NOT NULL
       OR EXISTS (SELECT 1 FROM unnest(NEW.allowed_evidence_purposes) p WHERE p IS NULL OR length(btrim(p)) = 0 OR length(p) > 80)
       OR cardinality(NEW.allowed_evidence_purposes) <> (SELECT count(DISTINCT p) FROM unnest(NEW.allowed_evidence_purposes) p)) THEN
      RAISE EXCEPTION 'admission evidence criteria must be complete';
    END IF;
    IF NEW.policy_kind = 'OFFER_TERMS' AND
      (NEW.terms_version IS NULL OR length(btrim(NEW.terms_version)) = 0 OR cardinality(NEW.allowed_evidence_purposes) <> 0) THEN
      RAISE EXCEPTION 'admission offer terms must be complete';
    END IF;
    SELECT max(version) INTO current_version FROM public.admission_policy_versions
      WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id AND policy_kind = NEW.policy_kind;
  ELSIF TG_TABLE_NAME = 'admission_expiry_policy_versions' THEN
    operation := 'school.named_approver.admissions.expiry';
    SELECT max(version) INTO current_version FROM public.admission_expiry_policy_versions
      WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id;
  ELSE
    operation := 'school.named_approver.admissions.capacity';
    SELECT max(version) INTO current_version FROM public.admission_capacity_versions
      WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
        AND programme_id = NEW.programme_id AND period_id = NEW.period_id;
    SELECT count(*), max(slot_no) INTO occupied, highest_slot FROM public.admission_capacity_reservations
      WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
        AND programme_id = NEW.programme_id AND period_id = NEW.period_id AND state = 'RESERVED';
    IF NEW.capacity < occupied OR NEW.capacity < coalesce(highest_slot, 0) THEN
      RAISE EXCEPTION 'admission capacity below active reservations';
    END IF;
  END IF;
  IF NEW.version <> coalesce(current_version, 0) + 1 THEN
    RAISE EXCEPTION 'admission publication base version is stale';
  END IF;
  PERFORM g.id FROM public.access_grants g
    WHERE g.id = NEW.grant_id AND g.tenant_id = NEW.tenant_id AND g.organization_id = NEW.organization_id
      AND g.scope_kind = 'SCHOOL' AND g.principal_id = NEW.signed_by
      AND g.role IS NULL AND NOT g.delegable AND g.granted_by <> NEW.signed_by AND g.status = 'ACTIVE'
      AND g.operations = ARRAY[operation] AND cardinality(g.purposes) = 0 AND cardinality(g.forbidden_purposes) = 0
      AND g.effective_from <= statement_timestamp() AND (g.effective_to IS NULL OR g.effective_to > statement_timestamp())
      AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r
        WHERE r.tenant_id = NEW.tenant_id AND r.organization_id = NEW.organization_id AND r.grant_id = g.id)
      AND EXISTS (SELECT 1 FROM public.access_grant_events e
        WHERE e.tenant_id = NEW.tenant_id AND e.organization_id = NEW.organization_id
          AND e.grant_id = g.id AND e.kind = 'ISSUED' AND e.actor_id = g.granted_by);
  IF NOT FOUND THEN RAISE EXCEPTION 'admission publication grant not found'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.admission_publication_insert_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER admission_policy_publication_insert BEFORE INSERT ON public.admission_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_insert_guard();
CREATE TRIGGER admission_expiry_publication_insert BEFORE INSERT ON public.admission_expiry_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_insert_guard();
CREATE TRIGGER admission_capacity_publication_insert BEFORE INSERT ON public.admission_capacity_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_insert_guard();

CREATE FUNCTION public.admission_publication_history_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'admission publication versions are append-only';
END $$;
REVOKE ALL ON FUNCTION public.admission_publication_history_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER admission_policy_publication_history BEFORE UPDATE OR DELETE ON public.admission_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_history_guard();
CREATE TRIGGER admission_policy_publication_truncate BEFORE TRUNCATE ON public.admission_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.admission_publication_history_guard();
CREATE TRIGGER admission_expiry_publication_truncate BEFORE TRUNCATE ON public.admission_expiry_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.admission_publication_history_guard();
CREATE TRIGGER admission_capacity_publication_truncate BEFORE TRUNCATE ON public.admission_capacity_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.admission_publication_history_guard();

-- A second INSERT guard leaves all prior reservation immutability checks intact.
-- After waiting on the same school lock, a stale capacity reference is refused:
-- an old higher version can never over-admit after a lower publication commits.
CREATE FUNCTION public.admission_reservation_current_capacity_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE latest_id uuid;
BEGIN
  PERFORM id FROM public.organizations
    WHERE tenant_id = NEW.tenant_id AND id = NEW.organization_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'admission reservation school not found'; END IF;
  SELECT id INTO latest_id FROM public.admission_capacity_versions
    WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
      AND programme_id = NEW.programme_id AND period_id = NEW.period_id
    ORDER BY version DESC LIMIT 1;
  IF latest_id IS DISTINCT FROM NEW.capacity_version_id THEN
    RAISE EXCEPTION 'admission reservation capacity version is stale';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.admission_reservation_current_capacity_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER admission_reservation_current_capacity BEFORE INSERT ON public.admission_capacity_reservations
  FOR EACH ROW EXECUTE FUNCTION public.admission_reservation_current_capacity_guard();
COMMIT;

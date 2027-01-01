-- J203 FR-032/035. Additive: no changes to stored rules or retained reports.
-- Restore path: additive. Drain requests and preserve the replay ledger before
--   a forward migration removes the two new triggers, guard function and intent table.
BEGIN;
CREATE TABLE public.sync_retention_intents (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  principal_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  operation varchar(16) NOT NULL CHECK (operation IN ('draft','publish','terminate','keep')),
  request_digest char(64) NOT NULL,
  outcome_id uuid NOT NULL,
  PRIMARY KEY (tenant_id, intent_id)
);
ALTER TABLE public.sync_retention_intents ENABLE ROW LEVEL SECURITY;
CREATE POLICY sync_retention_intents_deny_direct ON public.sync_retention_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.sync_retention_intents FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.sync_retention_intents TO service_role;

-- Complement the immutable-column and transition checks in 20261230031305.
CREATE FUNCTION public.sync_retention_evidence_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'retention rules cannot be removed';
  END IF;
  IF (TG_OP = 'INSERT' AND NEW.state <> 'draft')
     OR (TG_OP = 'UPDATE' AND OLD.id IS DISTINCT FROM NEW.id)
     OR NEW.drafted_by IS NULL
     OR (NEW.state = 'draft' AND (NEW.approved_by IS NOT NULL OR NEW.approved_at IS NOT NULL OR NEW.valid_from IS NOT NULL))
     OR (NEW.state <> 'draft' AND (NEW.approved_by IS NULL OR NEW.approved_at IS NULL OR NEW.valid_from IS NULL))
     OR (NEW.state <> 'ended' AND (NEW.terminated_by IS NOT NULL OR NEW.valid_to IS NOT NULL OR NEW.terminate_reason IS NOT NULL))
     OR (NEW.state = 'ended' AND (NEW.terminated_by IS NULL OR NEW.valid_to IS NULL OR NEW.valid_to < NEW.valid_from
          OR coalesce(NEW.terminate_reason, '') !~ '[^[:space:]]'))
     OR (NEW.state = 'live' AND EXISTS (
       SELECT 1 FROM public.sync_retention_rules r WHERE r.tenant_id = NEW.tenant_id
       AND r.organization_id = NEW.organization_id AND r.version > NEW.version)) THEN
    RAISE EXCEPTION 'invalid retention rule transition';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER sync_retention_evidence_guard BEFORE INSERT OR UPDATE OR DELETE
  ON public.sync_retention_rules FOR EACH ROW EXECUTE FUNCTION public.sync_retention_evidence_guard();
CREATE TRIGGER sync_retention_truncate_guard BEFORE TRUNCATE
  ON public.sync_retention_rules FOR EACH STATEMENT EXECUTE FUNCTION public.sync_retention_evidence_guard();
COMMIT;

-- Feature 33 FR-016: the readers take a row of these three version tables as in
-- force, so none may be committed without the publication that claims it. The
-- check runs at commit because the publication's foreign key makes the version
-- row come first. It fires on new rows only: no existing row is checked,
-- changed or backfilled. Additive: one function and three constraint triggers.
--
-- Restore path: forward recovery. Reversal is a new migration that drops the
-- three triggers and then the function. A data-only restore of these tables
-- must load each version row and its publication in one transaction, or run
-- with the triggers disabled.
BEGIN;

CREATE OR REPLACE FUNCTION public.bpa_governed_version_require_publication()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  claimed boolean := false;
BEGIN
  IF TG_TABLE_NAME = 'security_entry_procedures' THEN
    claimed := EXISTS (
      SELECT 1 FROM public.security_entry_procedure_publications AS p
      WHERE p.tenant_id = NEW.tenant_id
        AND p.organization_id = NEW.organization_id
        AND p.version = NEW.version
    );
  ELSIF TG_TABLE_NAME = 'security_retention_policies' THEN
    claimed := EXISTS (
      SELECT 1 FROM public.security_retention_policy_publications AS p
      WHERE p.tenant_id = NEW.tenant_id
        AND p.organization_id = NEW.organization_id
        AND p.record_kind = NEW.record_kind
        AND p.retention_class = NEW.retention_class
        AND p.version = NEW.version
    );
  ELSIF TG_TABLE_NAME = 'security_profile_versions' THEN
    claimed := EXISTS (
      SELECT 1 FROM public.security_profile_version_publications AS p
      WHERE p.profile_id = NEW.profile_id
        AND p.version = NEW.version
    );
  END IF;
  IF claimed THEN
    RETURN NULL;
  END IF;
  RAISE EXCEPTION '% has a row no publication claims', TG_TABLE_NAME
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_governed_version_require_publication()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS security_entry_procedures_published
  ON public.security_entry_procedures;
CREATE CONSTRAINT TRIGGER security_entry_procedures_published
  AFTER INSERT ON public.security_entry_procedures
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_version_require_publication();

DROP TRIGGER IF EXISTS security_retention_policies_published
  ON public.security_retention_policies;
CREATE CONSTRAINT TRIGGER security_retention_policies_published
  AFTER INSERT ON public.security_retention_policies
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_version_require_publication();

DROP TRIGGER IF EXISTS security_profile_versions_published
  ON public.security_profile_versions;
CREATE CONSTRAINT TRIGGER security_profile_versions_published
  AFTER INSERT ON public.security_profile_versions
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_version_require_publication();

COMMIT;

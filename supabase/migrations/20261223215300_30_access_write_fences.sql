-- FR-019: a removal (staff exit, deprovision) must not be overtaken by a grant
-- written, or a revocation recorded, while it runs. It runs SERIALIZABLE, so a
-- write it has not seen is noticed only through a row both sides write. This is
-- that row: one per school and one per person. A trigger writes it for every
-- grant writer; the removal writes it itself, so PostgreSQL aborts and retries
-- the removal when a writer committed after its snapshot.
-- Carries no authority and no history. Additive; no existing row changes.
-- Forward recovery: drop the two triggers in a later additive migration; the
-- table can then stay unused.
BEGIN;

CREATE TABLE IF NOT EXISTS public.access_write_fences (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  subject_kind varchar(8) NOT NULL CHECK (subject_kind IN ('school', 'person')),
  subject_id uuid NOT NULL,
  writes bigint NOT NULL DEFAULT 1,
  CONSTRAINT access_write_fences_pkey PRIMARY KEY (tenant_id, subject_kind, subject_id)
);

ALTER TABLE public.access_write_fences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_write_fences_deny_direct ON public.access_write_fences;
CREATE POLICY access_write_fences_deny_direct ON public.access_write_fences
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.access_write_fences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.access_write_fences TO service_role;

CREATE OR REPLACE FUNCTION public.mark_access_grant_write()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE person uuid;
BEGIN
  -- PLATFORM grants belong to no tenant and no removal of one.
  IF NEW.tenant_id IS NULL THEN RETURN NULL; END IF;
  IF TG_TABLE_NAME = 'access_grants' THEN
    person := NEW.principal_id;
  ELSE
    SELECT g.principal_id INTO person FROM public.access_grants g
     WHERE g.id = NEW.grant_id AND g.tenant_id = NEW.tenant_id;
  END IF;
  -- School before person: the lock order every grant writer already follows.
  INSERT INTO public.access_write_fences AS f (tenant_id, subject_kind, subject_id)
  SELECT NEW.tenant_id, s.kind, s.id
    FROM (VALUES ('school', NEW.organization_id), ('person', person)) AS s(kind, id)
   WHERE s.id IS NOT NULL
   ORDER BY s.kind DESC
  ON CONFLICT (tenant_id, subject_kind, subject_id)
  DO UPDATE SET writes = f.writes + 1;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_access_grant_write() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_access_grant_write() TO service_role;

DROP TRIGGER IF EXISTS access_grants_write_fence ON public.access_grants;
CREATE TRIGGER access_grants_write_fence
AFTER INSERT OR UPDATE ON public.access_grants
FOR EACH ROW EXECUTE FUNCTION public.mark_access_grant_write();
DROP TRIGGER IF EXISTS access_grant_revocations_write_fence ON public.access_grant_revocations;
CREATE TRIGGER access_grant_revocations_write_fence
AFTER INSERT ON public.access_grant_revocations
FOR EACH ROW EXECUTE FUNCTION public.mark_access_grant_write();

COMMIT;

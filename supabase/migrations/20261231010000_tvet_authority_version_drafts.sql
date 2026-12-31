-- J160-AUTHORITY-DATA (feature 91, INV-AUTHZ-600): a regulator authority version
-- and an accreditor vocabulary version are drafted by one person and published
-- by another. A draft is kept as sent and is never changed. It is published when
-- a version row carries its id as intent_id.
-- Review declarations (gate 73)
-- Restore path: additive. One new table and one nullable column on each of the
--   two version tables; reversal is a new migration that drops them. Drafts and
--   document dates written since apply are lost by it.
-- End of review declarations.
BEGIN;

ALTER TABLE public.regulator_authority_versions
  ADD COLUMN IF NOT EXISTS source_document_date date;
ALTER TABLE public.accreditor_vocabulary_versions
  ADD COLUMN IF NOT EXISTS source_document_date date;

CREATE TABLE public.tvet_authority_version_drafts (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('regulator_authority', 'accreditor_vocabulary')),
  subject_id uuid NOT NULL,
  base_version_no integer NOT NULL CHECK (base_version_no >= 0),
  subject_name text NOT NULL CHECK (length(btrim(subject_name)) > 0),
  source_document_ref text NOT NULL CHECK (length(btrim(source_document_ref)) > 0),
  source_document_date date NOT NULL,
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  draft_digest varchar(64) NOT NULL,
  author_id uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION
);
CREATE INDEX tvet_authority_version_drafts_page
  ON public.tvet_authority_version_drafts (tenant_id, organization_id, family, id);

ALTER TABLE public.tvet_authority_version_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tvet_authority_version_drafts FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.tvet_authority_version_drafts TO service_role;
CREATE POLICY tvet_authority_version_drafts_no_client ON public.tvet_authority_version_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE FUNCTION public.tvet_authority_version_drafts_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'TVET_AUTHORITY_DRAFT_APPEND_ONLY';
END;
$$;
CREATE TRIGGER tvet_authority_version_drafts_immutable
  BEFORE UPDATE OR DELETE ON public.tvet_authority_version_drafts
  FOR EACH ROW EXECUTE FUNCTION public.tvet_authority_version_drafts_guard();
CREATE TRIGGER tvet_authority_version_drafts_no_truncate
  BEFORE TRUNCATE ON public.tvet_authority_version_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.tvet_authority_version_drafts_guard();

COMMIT;

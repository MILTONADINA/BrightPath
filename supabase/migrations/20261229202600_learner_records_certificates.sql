-- Feature 03 FR-015 (J099): content of a school certificate version. Issue date
-- and issuer are those of the publication, so no column holds them here, and no
-- number, code or document is generated. Additive only; no existing row moves.
--
-- Forward recovery: a new table nothing else depends on. To withdraw the change,
-- stop admitting the routes and ship a later forward migration; issued history
-- is not deleted or edited.

CREATE TABLE IF NOT EXISTS public.learner_certificate_details (
  version_id uuid PRIMARY KEY REFERENCES public.learner_record_versions(id),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  certificate_type varchar(100) NOT NULL CHECK (length(btrim(certificate_type)) > 0),
  title varchar(255) NOT NULL CHECK (length(btrim(title)) > 0),
  description varchar(2000),
  valid_until date,
  certificate_number varchar(100)
);

CREATE TRIGGER learner_certificate_details_scope
  BEFORE INSERT ON public.learner_certificate_details
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_detail_guard();
CREATE TRIGGER learner_certificate_details_append_only
  BEFORE UPDATE OR DELETE ON public.learner_certificate_details
  FOR EACH ROW EXECUTE FUNCTION public.learner_record_append_only_guard();
CREATE TRIGGER learner_certificate_details_no_truncate
  BEFORE TRUNCATE ON public.learner_certificate_details
  FOR EACH STATEMENT EXECUTE FUNCTION public.learner_record_append_only_guard();

ALTER TABLE public.learner_certificate_details ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learner_certificate_details
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.learner_certificate_details TO service_role;

-- Only the backend role; every client role stays without a policy or a grant.
CREATE POLICY learner_certificate_details_service_only
  ON public.learner_certificate_details TO service_role
  USING (true) WITH CHECK (true);

-- Reviewed authoritative import sources for J138/J192/J193/J194/J195/J197.
-- Closed platform catalogue families; tenant evidence carries both tenant and school.
-- Commercial terms cannot enter this store: their authority remains the price-list port.
-- governed_catalogue_sources CONTROL_PLANE owner: platform catalogue publication
-- governed_catalogue_source_decisions CONTROL_PLANE owner: platform catalogue publication
-- Forward recovery: stop the internal publisher; append a revocation or a fresh source version. Never rewrite history.
BEGIN;
CREATE TABLE public.governed_catalogue_sources (
  family text NOT NULL CHECK (family IN ('provider_operation_contracts', 'lms_video_provider_profiles',
    'exchange_connections', 'exchange_schema_versions', 'identifier_mappings', 'webhook_event_types')),
  source_ref text NOT NULL CHECK (btrim(source_ref) <> ''),
  source_version integer NOT NULL CHECK (source_version > 0),
  author_id uuid NOT NULL,
  scope_key text NOT NULL,
  tenant_id uuid,
  organization_id uuid,
  body jsonb NOT NULL CHECK (jsonb_typeof(body) = 'object'),
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (family, source_ref, source_version),
  CONSTRAINT governed_catalogue_sources_author_scope UNIQUE(family, source_ref, source_version, author_id, scope_key),
  CONSTRAINT governed_catalogue_sources_binding CHECK (coalesce(
    body->'projection'->>'family' = family AND body->>'sourceRef' = source_ref
    AND (body->>'sourceVersion')::integer = source_version AND body->>'authorId' = author_id::text, false)),
  CONSTRAINT governed_catalogue_sources_scope CHECK (coalesce(
    (family IN ('lms_video_provider_profiles', 'identifier_mappings') AND tenant_id IS NOT NULL AND organization_id IS NOT NULL
      AND scope_key = tenant_id::text || ':' || organization_id::text
      AND body->'projection'->'scope'->>'tenantId' = tenant_id::text
      AND body->'projection'->'scope'->>'organizationId' = organization_id::text)
    OR (family NOT IN ('lms_video_provider_profiles', 'identifier_mappings') AND tenant_id IS NULL AND organization_id IS NULL
      AND scope_key = 'platform'), false)),
  CONSTRAINT governed_catalogue_sources_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT
);
CREATE TABLE public.governed_catalogue_source_decisions (
  family text NOT NULL,
  source_ref text NOT NULL,
  source_version integer NOT NULL,
  author_id uuid NOT NULL,
  scope_key text NOT NULL,
  tenant_id uuid,
  organization_id uuid,
  decision_version integer NOT NULL CHECK (decision_version > 0),
  decision text NOT NULL CHECK (decision IN ('reviewed', 'revoked')),
  actor_id uuid NOT NULL CHECK (actor_id <> author_id),
  review_ref text NOT NULL CHECK (btrim(review_ref) <> ''),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  decided_at timestamptz(6) NOT NULL,
  PRIMARY KEY (family, source_ref, source_version, decision_version),
  CONSTRAINT governed_catalogue_source_decisions_source_fk FOREIGN KEY (family, source_ref, source_version, author_id, scope_key)
    REFERENCES public.governed_catalogue_sources(family, source_ref, source_version, author_id, scope_key) ON DELETE RESTRICT,
  CONSTRAINT governed_catalogue_source_decisions_scope CHECK (
    (family IN ('lms_video_provider_profiles', 'identifier_mappings') AND tenant_id IS NOT NULL AND organization_id IS NOT NULL
      AND scope_key = tenant_id::text || ':' || organization_id::text)
    OR (family NOT IN ('lms_video_provider_profiles', 'identifier_mappings') AND tenant_id IS NULL AND organization_id IS NULL
      AND scope_key = 'platform')),
  CONSTRAINT governed_catalogue_source_decisions_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX governed_catalogue_sources_scope_idx ON public.governed_catalogue_sources(tenant_id, organization_id, family);
CREATE INDEX governed_catalogue_source_decisions_scope_idx ON public.governed_catalogue_source_decisions(tenant_id, organization_id, family);
ALTER TABLE public.governed_catalogue_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.governed_catalogue_source_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY governed_catalogue_sources_deny_direct ON public.governed_catalogue_sources
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY governed_catalogue_source_decisions_deny_direct ON public.governed_catalogue_source_decisions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.governed_catalogue_sources, public.governed_catalogue_source_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.governed_catalogue_sources, public.governed_catalogue_source_decisions TO service_role;
CREATE TRIGGER governed_catalogue_sources_append_only BEFORE UPDATE OR DELETE ON public.governed_catalogue_sources
  FOR EACH ROW EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_catalogue_sources_no_truncate BEFORE TRUNCATE ON public.governed_catalogue_sources
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_catalogue_source_decisions_append_only BEFORE UPDATE OR DELETE ON public.governed_catalogue_source_decisions
  FOR EACH ROW EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_catalogue_source_decisions_no_truncate BEFORE TRUNCATE ON public.governed_catalogue_source_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
COMMIT;

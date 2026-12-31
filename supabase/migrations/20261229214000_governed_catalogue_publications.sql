-- J091/J135/J138/J192/J193/J194/J195/J197: immutable publication provenance.
-- NestJS derives scope from reviewed sources and independently checks platform
-- review / institution-named grants. Platform families and school families live
-- in separate tables, so no row carries a nullable tenant or school.
-- No provider activation, default commercial terms, row rewrite or release grant.
-- Forward recovery: refuse publication and repair by a later additive migration; never rewrite retained facts.
-- Scope classes (scripts/check-migration-review.mjs):
--   governed_catalogue_publications CONTROL_PLANE  owner: platform catalogue publication
--   governed_school_catalogue_publications SCHOOL  owner: school catalogue publication
-- history: governed_catalogue_publications, governed_school_catalogue_publications
BEGIN;
CREATE TABLE public.governed_catalogue_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family text NOT NULL CHECK (family IN (
    'plan_entitlements',
    'entitlement_operation_maps',
    'provider_operation_contracts',
    'exchange_connections',
    'exchange_schema_versions',
    'webhook_event_types')),
  catalogue_key text NOT NULL CHECK (btrim(catalogue_key) <> ''),
  publication_version integer NOT NULL CHECK (publication_version > 0),
  source_ref text NOT NULL CHECK (btrim(source_ref) <> ''),
  source_version integer NOT NULL CHECK (source_version > 0),
  author_id uuid NOT NULL,
  reviewer_id uuid NOT NULL,
  review_ref text NOT NULL CHECK (btrim(review_ref) <> ''),
  provenance_ref text NOT NULL CHECK (btrim(provenance_ref) <> ''),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  reviewed_at timestamptz(6) NOT NULL,
  effective_from timestamptz(6) NOT NULL,
  effective_to timestamptz(6) NOT NULL,
  supersedes_id uuid REFERENCES public.governed_catalogue_publications(id) ON DELETE RESTRICT,
  source_digest text NOT NULL CHECK (source_digest ~ '^[0-9a-f]{64}$'),
  target_ref text NOT NULL CHECK (btrim(target_ref) <> ''),
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT governed_catalogue_publications_separate_review CHECK (author_id <> reviewer_id),
  CONSTRAINT governed_catalogue_publications_window CHECK (effective_to > effective_from),
  CONSTRAINT governed_catalogue_publications_version UNIQUE (family, catalogue_key, publication_version),
  CONSTRAINT governed_catalogue_publications_source UNIQUE (family, source_ref, source_version)
);
ALTER TABLE public.governed_catalogue_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY governed_catalogue_publications_deny_direct ON public.governed_catalogue_publications
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.governed_catalogue_publications FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.governed_catalogue_publications TO service_role;
CREATE FUNCTION public.reject_governed_catalogue_publication_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'governed catalogue publication history is append-only' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER governed_catalogue_publications_append_only
  BEFORE UPDATE OR DELETE ON public.governed_catalogue_publications
  FOR EACH ROW EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_catalogue_publications_no_truncate
  BEFORE TRUNCATE ON public.governed_catalogue_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TABLE public.governed_school_catalogue_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family text NOT NULL CHECK (family IN (
    'lms_video_provider_profiles',
    'identifier_mappings')),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  catalogue_key text NOT NULL CHECK (btrim(catalogue_key) <> ''),
  publication_version integer NOT NULL CHECK (publication_version > 0),
  source_ref text NOT NULL CHECK (btrim(source_ref) <> ''),
  source_version integer NOT NULL CHECK (source_version > 0),
  author_id uuid NOT NULL,
  reviewer_id uuid NOT NULL,
  review_ref text NOT NULL CHECK (btrim(review_ref) <> ''),
  provenance_ref text NOT NULL CHECK (btrim(provenance_ref) <> ''),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  reviewed_at timestamptz(6) NOT NULL,
  effective_from timestamptz(6) NOT NULL,
  effective_to timestamptz(6) NOT NULL,
  supersedes_id uuid,
  source_digest text NOT NULL CHECK (source_digest ~ '^[0-9a-f]{64}$'),
  target_ref text NOT NULL CHECK (btrim(target_ref) <> ''),
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT governed_school_catalogue_pub_separate_review CHECK (author_id <> reviewer_id),
  CONSTRAINT governed_school_catalogue_pub_window CHECK (effective_to > effective_from),
  CONSTRAINT governed_school_catalogue_pub_version UNIQUE (tenant_id, organization_id, family, catalogue_key, publication_version),
  CONSTRAINT governed_school_catalogue_pub_source UNIQUE (tenant_id, organization_id, family, source_ref, source_version),
  CONSTRAINT governed_school_catalogue_pub_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT governed_school_catalogue_pub_scope_id UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT governed_school_catalogue_pub_supersedes_fk FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.governed_school_catalogue_publications(tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX governed_school_catalogue_publications_scope_idx
  ON public.governed_school_catalogue_publications(tenant_id, organization_id, family, catalogue_key);
ALTER TABLE public.governed_school_catalogue_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY governed_school_catalogue_publications_deny_direct ON public.governed_school_catalogue_publications
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.governed_school_catalogue_publications FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.governed_school_catalogue_publications TO service_role;
CREATE TRIGGER governed_school_catalogue_publications_append_only
  BEFORE UPDATE OR DELETE ON public.governed_school_catalogue_publications
  FOR EACH ROW EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
CREATE TRIGGER governed_school_catalogue_publications_no_truncate
  BEFORE TRUNCATE ON public.governed_school_catalogue_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_governed_catalogue_publication_mutation();
COMMIT;

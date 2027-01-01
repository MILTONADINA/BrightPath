BEGIN;
CREATE TABLE public.tertiary_period_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  period_key varchar(64) NOT NULL,
  intent_id varchar(128) NOT NULL,
  author_id uuid NOT NULL,
  payload text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published boolean NOT NULL DEFAULT false,
  UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.tertiary_period_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY tertiary_period_drafts_deny_direct ON public.tertiary_period_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
-- Legacy semesters have no authoritative leaf: never infer one or rewrite them.
CREATE TABLE public.tertiary_semester_links (
  semester_id uuid PRIMARY KEY REFERENCES public.semesters(id),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  period_key varchar(64) NOT NULL,
  period_version integer NOT NULL,
  period_model varchar(16) NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  CONSTRAINT semester_period_identity UNIQUE (tenant_id, organization_id, period_key),
  CONSTRAINT semester_publication FOREIGN KEY (tenant_id, organization_id, period_key, period_version)
    REFERENCES public.tertiary_academic_period_versions(tenant_id, organization_id, period_key, version)
);
ALTER TABLE public.tertiary_semester_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY tertiary_semester_links_deny_direct ON public.tertiary_semester_links
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;

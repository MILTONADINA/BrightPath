-- feature-36 FR-016 (BP-SCHOOL-RENAME-001, US-36.4).
--
-- Append-only display-name versions for a school leaf. A rename appends one
-- row; tenant, group, leaf organization and school identity are unchanged, so
-- academic and financial references are unaffected. The current name is the
-- highest version. Replay with the same intent_id returns the stored version.
--
-- Tenant-scoped: carries tenant_id and the ADR-006 leaf organization_id, with
-- a same-scope foreign key to schools(id, tenant_id).
BEGIN;

ALTER TABLE public.schools
  ADD CONSTRAINT schools_id_tenant_key UNIQUE (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.school_name_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  school_id       uuid NOT NULL,
  version         integer NOT NULL CHECK (version >= 1),
  display_name    varchar(255) NOT NULL CHECK (btrim(display_name) <> ''),
  intent_id       text NOT NULL CHECK (char_length(intent_id) BETWEEN 16 AND 200),
  actor_id        uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_name_versions_school_scope_fk
    FOREIGN KEY (school_id, tenant_id) REFERENCES public.schools(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT school_name_versions_version_key UNIQUE (school_id, version),
  CONSTRAINT school_name_versions_intent_key UNIQUE (school_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_school_name_versions_tenant_org
  ON public.school_name_versions (tenant_id, organization_id);

-- Append-only: an existing version row cannot be updated or deleted.
CREATE OR REPLACE FUNCTION public.school_name_versions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'school_name_versions is append-only';
END;
$$;

DROP TRIGGER IF EXISTS school_name_versions_no_update ON public.school_name_versions;
CREATE TRIGGER school_name_versions_no_update
  BEFORE UPDATE OR DELETE ON public.school_name_versions
  FOR EACH ROW EXECUTE FUNCTION public.school_name_versions_append_only();

ALTER TABLE public.school_name_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_name_versions FROM anon, authenticated;

DROP POLICY IF EXISTS school_name_versions_deny_direct ON public.school_name_versions;
CREATE POLICY school_name_versions_deny_direct ON public.school_name_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Expand: every existing school gets its current name as version 1, so the
-- compare-and-set rename has a base version for every school.
INSERT INTO public.school_name_versions
  (tenant_id, organization_id, school_id, version, display_name, intent_id)
SELECT s.tenant_id, s.organization_id, s.id, 1,
       left(btrim(s.name), 255),
       'backfill:' || s.id::text
FROM public.schools s
WHERE btrim(s.name) <> ''
ON CONFLICT (school_id, version) DO NOTHING;

COMMIT;

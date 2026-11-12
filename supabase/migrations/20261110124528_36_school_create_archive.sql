-- Feature 36 FR-014 (BP-SCHOOL-CREATE-001) and FR-013 (BP-SCHOOL-ARCHIVE-001).
-- Expand-only: two append-only fact tables and one nullable leaf-scope marker.
-- Nothing is dropped, rewritten or deleted. Static per-table RLS, no DO/EXECUTE.
-- Depends on 20261110185732_36_tenancy_lifecycle.sql
--   (public.tenancy_lifecycle_append_only_guard) and
-- 20261112070854_36_tenancy_lifecycle_controls.sql
--   (idx_organizations_tenant_org_identity on organizations (tenant_id, id)).

-- ADR-006 item 8: the leaf scope carries its own archive marker so the school
-- profile (schools.archived_at, already present) and the leaf organization are
-- marked together. Deliberately NOT is_active: archive blocks only the mapped
-- new operations, never reads, exports or recovery.
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS archived_at timestamptz NULL;

-- Composite same-scope FK target for the paired profile.
CREATE UNIQUE INDEX IF NOT EXISTS idx_schools_tenant_identity
  ON public.schools (tenant_id, id);

-- FR-014: one durable creation per intent; exactly one per created leaf.
CREATE TABLE IF NOT EXISTS public.school_creations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  group_root_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  display_name varchar(255) NOT NULL CHECK (length(display_name) BETWEEN 1 AND 255),
  school_type varchar(50) NOT NULL
    CHECK (school_type IN ('pre_primary', 'primary', 'secondary', 'tertiary', 'k12')),
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_creations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_creations_leaf_key UNIQUE (tenant_id, organization_id),
  CONSTRAINT school_creations_profile_key UNIQUE (tenant_id, school_id),
  CONSTRAINT school_creations_distinct_nodes CHECK (group_root_id <> organization_id),
  CONSTRAINT school_creations_root_fkey FOREIGN KEY (tenant_id, group_root_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT school_creations_leaf_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT school_creations_profile_fkey FOREIGN KEY (tenant_id, school_id)
    REFERENCES public.schools (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_school_creations_scope
  ON public.school_creations (tenant_id, group_root_id, created_at);

-- FR-013: one append-only archive fact per leaf (no unarchive path is specified).
CREATE TABLE IF NOT EXISTS public.school_archives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  school_id uuid NOT NULL,
  reason text NOT NULL CHECK (length(reason) BETWEEN 3 AND 500),
  archived_at timestamptz NOT NULL,
  intent_id varchar(128) NOT NULL,
  request_digest varchar(64) NOT NULL,
  actor_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_archives_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_archives_leaf_key UNIQUE (tenant_id, organization_id),
  CONSTRAINT school_archives_leaf_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT school_archives_profile_fkey FOREIGN KEY (tenant_id, school_id)
    REFERENCES public.schools (tenant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_school_archives_scope
  ON public.school_archives (tenant_id, organization_id, created_at);

-- Append-only facts (reuses the feature 36 guard).
CREATE TRIGGER school_creations_append_only
  BEFORE UPDATE OR DELETE ON public.school_creations
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();
CREATE TRIGGER school_archives_append_only
  BEFORE UPDATE OR DELETE ON public.school_archives
  FOR EACH ROW EXECUTE FUNCTION public.tenancy_lifecycle_append_only_guard();

-- RLS on, direct client access denied (static, per table).
ALTER TABLE public.school_creations ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_creations_deny_direct ON public.school_creations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.school_archives ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_archives_deny_direct ON public.school_archives
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

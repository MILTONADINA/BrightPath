-- ============================================================================
-- Migration: Curriculum backing tables (subject_option_groups,
--            student_pathway_selections)
-- Date: 2026-07-14
-- Finding: dead-route drain residuals —
--   * POST /academic/subjects/option-groups had no backing store (and the GET
--     silently misrouted to academic/subjects/:id → ParseUUIDPipe 400).
--   * POST /institution/junior-secondary/pathways/select had no store (the
--     existing GET .../students/:id/pathway returned null "no selection yet").
--   Both portal features (subject option-groups admin, JSS pathway selection)
--   are real; these tables let the backend serve them.
--
-- Column shapes mirror the portal contracts (SubjectOptionGroup in
--   apps/portal/src/lib/subjects.ts; StudentPathwaySelection in
--   apps/portal/src/lib/api/institution/junior-secondary.ts).
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--   is_platform_admin(). tenant_id resolved from the JWT by the backend.
-- ============================================================================

-- ---------- subject_option_groups ----------
CREATE TABLE IF NOT EXISTS public.subject_option_groups (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name              text NOT NULL,
  description       text,
  min_selections    integer NOT NULL DEFAULT 0,
  max_selections    integer NOT NULL DEFAULT 1,
  applicable_levels text[] NOT NULL DEFAULT '{}',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subject_option_groups ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='subject_option_groups_tenant_iso' AND polrelid='public.subject_option_groups'::regclass) THEN
    CREATE POLICY subject_option_groups_tenant_iso ON public.subject_option_groups
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_subject_option_groups_tenant ON public.subject_option_groups(tenant_id);

-- ---------- student_pathway_selections ----------
-- 20260117000000_baseline.sql created an EMPTY, UNUSED placeholder with
-- different columns (selected_subjects/approved vs selected_electives/status);
-- 0 rows, no FK dependents (verified on prod), never wired → DROP + recreate to
-- the real contract. subject_option_groups (above) is genuinely new. Safe.
DROP TABLE IF EXISTS public.student_pathway_selections CASCADE;
CREATE TABLE IF NOT EXISTS public.student_pathway_selections (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  pathway_id        uuid NOT NULL,
  academic_year_id  uuid NOT NULL,
  selected_electives text[] NOT NULL DEFAULT '{}',
  selection_date    date NOT NULL DEFAULT CURRENT_DATE,
  approved_by       uuid,
  approved_at       timestamptz,
  status            text NOT NULL DEFAULT 'pending',
  created_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.student_pathway_selections ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='student_pathway_selections_tenant_iso' AND polrelid='public.student_pathway_selections'::regclass) THEN
    CREATE POLICY student_pathway_selections_tenant_iso ON public.student_pathway_selections
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_tenant  ON public.student_pathway_selections(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_student ON public.student_pathway_selections(student_id);
-- Latest selection per student wins on read.
CREATE INDEX IF NOT EXISTS idx_student_pathway_selections_recent
  ON public.student_pathway_selections(tenant_id, student_id, created_at DESC);

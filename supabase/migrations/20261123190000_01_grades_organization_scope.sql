-- FR-016 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): expand step only.
--
-- The live grades rows carried tenant_id but not the school leaf, so no grade
-- read or write could predicate the leaf it belongs to. assessments already
-- carries organization_id (20261110081422_assessment_policy_definition_versions);
-- grades does not, and it is the first table of this row that is still
-- unscoped. This migration adds the nullable leaf column, backfills from the
-- owning class and indexes the new scope pair.
--
-- The real relation is grades.class_section_id -> public.class_sections(id)
-- -> class_sections.class_id -> public.classes(id) -> classes.organization_id.
-- (grades.class_section_id is a class_sections id, unlike
-- assessments.class_section_id, which is a classes id.) A section that has no
-- parent class falls back to the grade's assessment, whose own school leaf was
-- backfilled from its class in 20261110081422. A grade left NULL by both passes
-- cannot be resolved unambiguously and is not visible to the new leaf-scoped
-- reads. NULL is never read as a wildcard.
--
-- RLS is unchanged: public.grades already has RLS enabled and this migration
-- adds no policy or grant. Backend Prisma runs as service_role and bypasses
-- RLS, so the backend predicates added with this column are the isolation.
--
-- ROLLBACK (manual):
--   DROP INDEX IF EXISTS public.idx_grades_tenant_organization;
--   ALTER TABLE public.grades DROP CONSTRAINT IF EXISTS grades_organization_tenant_fk;
--   ALTER TABLE public.grades DROP COLUMN IF EXISTS organization_id;
BEGIN;

ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.grades g
   SET organization_id = c.organization_id
  FROM public.class_sections s
  JOIN public.classes c
    ON c.id = s.class_id
   AND c.tenant_id = s.tenant_id
 WHERE g.organization_id IS NULL
   AND s.id = g.class_section_id
   AND s.tenant_id = g.tenant_id
   AND c.organization_id IS NOT NULL;

-- Fallback: a section without a parent class inherits its assessment's leaf.
UPDATE public.grades g
   SET organization_id = a.organization_id
  FROM public.assessments a
 WHERE g.organization_id IS NULL
   AND a.id = g.assessment_id
   AND a.tenant_id = g.tenant_id
   AND a.organization_id IS NOT NULL;

ALTER TABLE public.grades DROP CONSTRAINT IF EXISTS grades_organization_tenant_fk;
ALTER TABLE public.grades ADD CONSTRAINT grades_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id);

CREATE INDEX IF NOT EXISTS idx_grades_tenant_organization
  ON public.grades (tenant_id, organization_id);

COMMIT;

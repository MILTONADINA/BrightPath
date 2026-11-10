-- feature-24 (BPA-LOCALE-POLICY): versioned, school-scoped academic definitions.
-- Covers BP-ACADEMIC-LEVEL-001 (US-24.1, FR-012) and BP-ACADEMIC-SUBJECT-001
-- (US-24.2, FR-013). Expand-only: adds tables and nullable/defaulted columns,
-- backfills subject school scope and quarantines anything unresolvable. It never
-- deletes or rewrites an existing subject name, code or grade reference.
--
-- Decisions carried in this file:
--  * Subject school scope is backfilled from class/assignment references
--    (classes.organization_id). A subject whose references resolve to no school,
--    or to more than one school, is quarantined: organization_id stays NULL and
--    needs_school_assignment = true. It is never defaulted to tenant-wide.
--  * Duplicate normalised codes inside one school are quarantined the same way,
--    keeping the earliest row assigned.
--  * The tenant-wide unique index subjects_tenant_id_code_key is dropped: two
--    schools of one tenant may use the same code. Uniqueness is per school among
--    ACTIVE rows (superseded and archived rows are history, not definitions).
--  * Level versions are append-only. A version's end is derived from the next
--    version's effective_from, so supersession never updates a prior row.
--  * Level-structure rows carry no schema variant: the institution_schema_variants
--    catalogue is empty, so schema_variant_id must stay NULL (FR-009).

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Level structures (versioned, school-scoped, append-only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_level_structures (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  institution_type text NOT NULL CHECK (
    institution_type IN ('PRE_PRIMARY', 'PRIMARY', 'SECONDARY', 'TERTIARY', 'TVET')
  ),
  schema_variant_id uuid CONSTRAINT academic_level_structures_schema_variant_null CHECK (schema_variant_id IS NULL),
  version           integer NOT NULL CHECK (version >= 1),
  effective_from    date NOT NULL,
  supersedes_id     uuid,
  is_legacy         boolean NOT NULL DEFAULT false,
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_by        uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_level_structures_version_key
    UNIQUE (tenant_id, organization_id, version),
  CONSTRAINT academic_level_structures_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT academic_level_structures_scope_key
    UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT academic_level_structures_supersedes_fk
    FOREIGN KEY (supersedes_id, tenant_id, organization_id)
    REFERENCES public.academic_level_structures (id, tenant_id, organization_id)
);

CREATE TABLE IF NOT EXISTS public.academic_levels (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  structure_id     uuid NOT NULL,
  ordinal          integer NOT NULL CHECK (ordinal >= 1),
  code             varchar(20) NOT NULL CHECK (btrim(code) <> ''),
  code_normalized  varchar(20) NOT NULL CHECK (code_normalized = upper(btrim(code))),
  name             varchar(100) NOT NULL CHECK (btrim(name) <> ''),
  CONSTRAINT academic_levels_structure_scope_fk
    FOREIGN KEY (structure_id, tenant_id, organization_id)
    REFERENCES public.academic_level_structures (id, tenant_id, organization_id)
    ON DELETE CASCADE,
  CONSTRAINT academic_levels_code_key UNIQUE (structure_id, code_normalized),
  CONSTRAINT academic_levels_ordinal_key UNIQUE (structure_id, ordinal)
);

CREATE INDEX IF NOT EXISTS idx_academic_level_structures_school
  ON public.academic_level_structures (tenant_id, organization_id, version DESC);

-- Superseded and created versions are immutable: any UPDATE or DELETE is refused.
CREATE OR REPLACE FUNCTION public.academic_level_rows_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'academic level versions are immutable'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS academic_level_structures_immutable ON public.academic_level_structures;
CREATE TRIGGER academic_level_structures_immutable
  BEFORE UPDATE OR DELETE ON public.academic_level_structures
  FOR EACH ROW EXECUTE FUNCTION public.academic_level_rows_immutable();

DROP TRIGGER IF EXISTS academic_levels_immutable ON public.academic_levels;
CREATE TRIGGER academic_levels_immutable
  BEFORE UPDATE OR DELETE ON public.academic_levels
  FOR EACH ROW EXECUTE FUNCTION public.academic_level_rows_immutable();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer and predicates every query on tenant and school.
ALTER TABLE public.academic_level_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_levels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academic_level_structures_deny_direct ON public.academic_level_structures;
CREATE POLICY academic_level_structures_deny_direct ON public.academic_level_structures
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS academic_levels_deny_direct ON public.academic_levels;
CREATE POLICY academic_levels_deny_direct ON public.academic_levels
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.academic_level_structures FROM anon, authenticated;
REVOKE ALL ON public.academic_levels FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Subjects: school (leaf) scope, quarantine, versioned status
-- ---------------------------------------------------------------------------
ALTER TABLE public.subjects
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS needs_school_assignment boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS code_normalized varchar(50),
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'superseded', 'archived')),
  ADD COLUMN IF NOT EXISTS curriculum_version varchar(50),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  ADD COLUMN IF NOT EXISTS prior_version_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS request_digest text CHECK (request_digest IS NULL OR request_digest ~ '^[0-9a-f]{64}$');

-- Backfill the normalised code (trim, NFC, collapse internal whitespace, upper).
UPDATE public.subjects
   SET code_normalized = upper(regexp_replace(btrim(normalize(code, NFC)), '\s+', ' ', 'g'))
 WHERE code_normalized IS NULL;

-- Backfill school scope only where every reference resolves to one school.
WITH resolved AS (
  SELECT cs_subject.subject_id AS subject_id, c.organization_id AS organization_id
    FROM (
      SELECT cs.subject_id, sec.class_id
        FROM public.class_subjects cs
        JOIN public.class_sections sec ON sec.id = cs.class_section_id
    ) cs_subject
    JOIN public.classes c ON c.id = cs_subject.class_id
  UNION
  SELECT sa.subject_id, c.organization_id
    FROM public.subject_assignments sa
    JOIN public.classes c ON c.id = sa.class_id
),
single_school AS (
  SELECT subject_id, (array_agg(DISTINCT organization_id))[1] AS organization_id
    FROM resolved
   GROUP BY subject_id
  HAVING count(DISTINCT organization_id) = 1
)
UPDATE public.subjects s
   SET organization_id = single_school.organization_id,
       needs_school_assignment = false
  FROM single_school
 WHERE s.id = single_school.subject_id
   AND s.organization_id IS NULL;

-- Quarantine duplicate normalised codes inside one school (keep the earliest).
WITH ranked AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY tenant_id, organization_id, code_normalized
           ORDER BY created_at, id
         ) AS rn
    FROM public.subjects
   WHERE organization_id IS NOT NULL AND status = 'active'
)
UPDATE public.subjects s
   SET organization_id = NULL,
       needs_school_assignment = true
  FROM ranked r
 WHERE s.id = r.id AND r.rn > 1;

-- The flag and the scope must agree: a subject is quarantined exactly when it
-- has no school. A NULL school is therefore never a wildcard.
ALTER TABLE public.subjects
  DROP CONSTRAINT IF EXISTS subjects_school_assignment_flag_check;
ALTER TABLE public.subjects
  ADD CONSTRAINT subjects_school_assignment_flag_check
  CHECK (needs_school_assignment = (organization_id IS NULL));

ALTER TABLE public.subjects ALTER COLUMN code_normalized SET NOT NULL;

-- Replace the tenant-wide code uniqueness with per-school uniqueness.
DROP INDEX IF EXISTS public.subjects_tenant_id_code_key;

CREATE UNIQUE INDEX IF NOT EXISTS subjects_school_code_active_key
  ON public.subjects (tenant_id, organization_id, code_normalized)
  WHERE status = 'active' AND organization_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_subjects_needs_school_assignment
  ON public.subjects (tenant_id, id)
  WHERE needs_school_assignment;

CREATE INDEX IF NOT EXISTS idx_subjects_school_status
  ON public.subjects (tenant_id, organization_id, status, id);

-- One row per logical intent (ZERO_OR_ONE): a replayed create or supersede with
-- the same intent resolves to the same row instead of a second definition.
CREATE UNIQUE INDEX IF NOT EXISTS subjects_tenant_intent_key
  ON public.subjects (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;

COMMIT;

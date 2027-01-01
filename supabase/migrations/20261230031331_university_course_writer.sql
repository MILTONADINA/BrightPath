-- Feature 88 FR-025 (PROVISIONAL, ledger BM-242): the one writer of university courses.
-- Additive: two nullable columns, one new table, one index replaced. No existing row is changed;
-- a row with no version row is published version 1.
-- Provisional migration version: renamed at the final join.
--
-- Restore path: forward recovery. university_course_versions is history and is retained.
-- The tenant-wide unique code index can be restored only while no two schools, and no retired
-- and live course, share a code.
BEGIN;

ALTER TABLE public.university_courses
  ADD COLUMN IF NOT EXISTS retired_at timestamptz,
  ADD COLUMN IF NOT EXISTS retired_by uuid;

-- A code is unique per tenant and school among live courses, which an index on this table cannot
-- express (the school is reached through the department). The writer checks it in a serializable
-- transaction.
DROP INDEX IF EXISTS public.university_courses_tenant_id_code_key;
CREATE INDEX IF NOT EXISTS university_courses_tenant_code_idx
  ON public.university_courses (tenant_id, code);

-- Only the backend service writes a course.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.university_courses FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.university_course_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id  uuid NOT NULL,
  -- No foreign key: a draft of a new course exists before its course row.
  course_id        uuid NOT NULL,
  department_id    uuid NOT NULL REFERENCES public.academic_departments(id) ON DELETE RESTRICT,
  version          integer NOT NULL CHECK (version >= 1),
  state            text NOT NULL CHECK (state IN ('draft', 'published')),
  code             text NOT NULL CHECK (btrim(code) <> ''),
  name             text NOT NULL CHECK (btrim(name) <> ''),
  description      text,
  credits          integer NOT NULL CHECK (credits >= 0),
  lecture_hours    integer NOT NULL DEFAULT 0 CHECK (lecture_hours >= 0),
  lab_hours        integer NOT NULL DEFAULT 0 CHECK (lab_hours >= 0),
  tutorial_hours   integer NOT NULL DEFAULT 0 CHECK (tutorial_hours >= 0),
  revision         integer NOT NULL DEFAULT 1,
  editor_ids       uuid[] NOT NULL DEFAULT '{}',
  intent_id        uuid,
  -- What the request id stood for when it was first sent; a later edit does not change it.
  intent_digest    text,
  published_by     uuid,
  published_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_course_versions_version_key UNIQUE (tenant_id, course_id, version),
  CONSTRAINT university_course_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT university_course_versions_intent_digest_check
    CHECK ((intent_id IS NULL) = (intent_digest IS NULL)),
  -- History is never erased by deleting what it belongs to.
  CONSTRAINT university_course_versions_school_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS university_course_versions_one_draft_key
  ON public.university_course_versions (tenant_id, course_id) WHERE state = 'draft';
CREATE INDEX IF NOT EXISTS university_course_versions_school_idx
  ON public.university_course_versions (tenant_id, organization_id, state, id);
CREATE INDEX IF NOT EXISTS university_course_versions_department_idx
  ON public.university_course_versions (department_id);
CREATE INDEX IF NOT EXISTS university_course_versions_organization_idx
  ON public.university_course_versions (organization_id);

ALTER TABLE public.university_course_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS university_course_versions_deny_direct ON public.university_course_versions;
CREATE POLICY university_course_versions_deny_direct ON public.university_course_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.university_course_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.university_course_versions TO service_role;

COMMIT;

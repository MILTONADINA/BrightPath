-- BP-TERTIARY-COURSE-VERSION-001 (FR-020 / US-88.9).
-- Immutable same-leaf course draft versions. Each version is one row; a
-- superseding draft is a new row with version + 1 and never an update, so an
-- offering, registration or achievement that cites an older version keeps it.
-- Prerequisite, co-requisite and equivalency references name course keys in
-- the same leaf school; cross-leaf references are refused by the service.
-- Course drafts are catalogue definitions only: no offering, registration or
-- achievement is created here.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_course_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  course_key         varchar(64) NOT NULL CHECK (btrim(course_key) <> ''),
  version            integer NOT NULL CHECK (version >= 1),
  prerequisites      text[] NOT NULL DEFAULT '{}',
  corequisites       text[] NOT NULL DEFAULT '{}',
  equivalencies      text[] NOT NULL DEFAULT '{}',
  load_units         jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(load_units) = 'object'),
  intent_id          varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_course_versions_version_key UNIQUE (tenant_id, organization_id, course_key, version),
  CONSTRAINT tertiary_course_versions_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_course_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_course_versions_deny_direct ON public.tertiary_course_versions;
CREATE POLICY tertiary_course_versions_deny_direct ON public.tertiary_course_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

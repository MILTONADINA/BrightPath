-- BP-TERTIARY-OFFERING-BROWSE-001 / BP-TERTIARY-REGISTRATION-DRAFT-001 (FR-022, FR-023 / US-88.10).
-- tertiary_browse_policies: the versioned, per-programme categories a learner may browse by;
--   no default (LB-07), so browsing refuses until a policy version is configured.
-- tertiary_registration_drafts: one advisory server draft per learner, programme and period.
--   A draft reserves no capacity and creates no fee or message; replace and discard are
--   compare-and-set on version and idempotent by the last applied intent_id.
-- tertiary_offering_publications gains an optional meeting slot so the advisory conflict
--   preview can compare published times; an offering with no slot is reported as unknown.
BEGIN;

ALTER TABLE public.tertiary_offering_publications
  ADD COLUMN IF NOT EXISTS slot_starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS slot_ends_at timestamptz;

ALTER TABLE public.tertiary_offering_publications
  DROP CONSTRAINT IF EXISTS tertiary_offering_publications_slot_ordered;
ALTER TABLE public.tertiary_offering_publications
  ADD CONSTRAINT tertiary_offering_publications_slot_ordered CHECK (
    (slot_starts_at IS NULL AND slot_ends_at IS NULL)
    OR (slot_starts_at IS NOT NULL AND slot_ends_at IS NOT NULL AND slot_ends_at > slot_starts_at)
  );

CREATE TABLE IF NOT EXISTS public.tertiary_browse_policies (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  programme_key      varchar(64) NOT NULL CHECK (btrim(programme_key) <> ''),
  version            integer NOT NULL CHECK (version >= 1),
  categories         text[] NOT NULL CHECK (cardinality(categories) >= 1),
  effective_from     date NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_browse_policies_version_key UNIQUE (tenant_id, organization_id, programme_key, version)
);

CREATE TABLE IF NOT EXISTS public.tertiary_registration_drafts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  programme_key      varchar(64) NOT NULL CHECK (btrim(programme_key) <> ''),
  period_key         varchar(64) NOT NULL CHECK (btrim(period_key) <> ''),
  choice_mode        varchar(32) NOT NULL CHECK (choice_mode IN ('learner_choice', 'administrator_placement')),
  version            integer NOT NULL CHECK (version >= 1),
  selections         jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(selections) = 'array'),
  discarded_at       timestamptz,
  last_intent_id     varchar(128) NOT NULL CHECK (btrim(last_intent_id) <> ''),
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_registration_drafts_scope_key UNIQUE (tenant_id, organization_id, student_id, programme_key, period_key),
  CONSTRAINT tertiary_registration_drafts_intent_key UNIQUE (tenant_id, last_intent_id)
);

ALTER TABLE public.tertiary_browse_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_browse_policies_deny_direct ON public.tertiary_browse_policies;
CREATE POLICY tertiary_browse_policies_deny_direct ON public.tertiary_browse_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_registration_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_registration_drafts_deny_direct ON public.tertiary_registration_drafts;
CREATE POLICY tertiary_registration_drafts_deny_direct ON public.tertiary_registration_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

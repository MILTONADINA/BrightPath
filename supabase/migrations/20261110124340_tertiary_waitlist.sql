-- BP-BLUEPRINT-0509-001 (FR-015 / US-88.7). Bounded waitlist offers.
-- tertiary_waitlist_policies: the versioned per-programme waitlist policy (offer expiry);
--   there is no default, so the waitlist stays disabled until a version is configured.
-- tertiary_waitlist_positions: ordered positions for a published offering; rank is explicit,
--   unique per offering, and a position keeps its place when another is offered.
-- tertiary_waitlist_offers: at most ONE time-bound offer per released seat (unique release_id);
--   an offer enrols nobody and reserves nothing.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_waitlist_policies (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  programme_key      varchar(64) NOT NULL CHECK (btrim(programme_key) <> ''),
  version            integer NOT NULL CHECK (version >= 1),
  offer_expiry_hours integer NOT NULL CHECK (offer_expiry_hours >= 1),
  effective_from     date NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_waitlist_policies_version_key UNIQUE (tenant_id, organization_id, programme_key, version)
);

CREATE TABLE IF NOT EXISTS public.tertiary_waitlist_positions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offering_id        uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  rank               integer NOT NULL CHECK (rank >= 1),
  status             varchar(16) NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'offered')),
  intent_id          varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_waitlist_positions_student_key UNIQUE (tenant_id, offering_id, student_id),
  CONSTRAINT tertiary_waitlist_positions_rank_key UNIQUE (tenant_id, offering_id, rank),
  CONSTRAINT tertiary_waitlist_positions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.tertiary_waitlist_offers (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offering_id        uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  release_id         uuid NOT NULL,
  status             varchar(24) NOT NULL CHECK (status IN ('offered', 'notification_pending')),
  expires_at         timestamptz NOT NULL,
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_waitlist_offers_release_key UNIQUE (tenant_id, release_id)
);

ALTER TABLE public.tertiary_waitlist_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_waitlist_policies_deny_direct ON public.tertiary_waitlist_policies;
CREATE POLICY tertiary_waitlist_policies_deny_direct ON public.tertiary_waitlist_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_waitlist_positions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_waitlist_positions_deny_direct ON public.tertiary_waitlist_positions;
CREATE POLICY tertiary_waitlist_positions_deny_direct ON public.tertiary_waitlist_positions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_waitlist_offers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_waitlist_offers_deny_direct ON public.tertiary_waitlist_offers;
CREATE POLICY tertiary_waitlist_offers_deny_direct ON public.tertiary_waitlist_offers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

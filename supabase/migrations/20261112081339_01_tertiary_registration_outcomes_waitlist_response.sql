-- Feature 88 migration: registration outcomes, fee obligations, waitlist offer response.
-- Feature 88. BP-BLUEPRINT-0507-001 (FR-007 / FR-008 / US-88.5) and BP-BLUEPRINT-0509-001 (FR-015 / US-88.7).
--
-- (1) Registration commit outcomes.
--   tertiary_registration_aggregates gains the explicit all_or_none flag, the fee decision and a
--   'partial' status. A partial aggregate commits only the courses with a seat.
--   tertiary_registration_course_outcomes: one row per REQUESTED course of an aggregate (committed,
--   or not_committed with a typed reason) so a partial schedule never reads as complete.
--   tertiary_registration_fee_obligations: a conditional exact-money obligation identity recorded
--   only when an approved fee policy requires one. status is only ever 'conditional'; no paid
--   status exists here (payment belongs to the finance lane).
-- (2) Waitlist offer response and expiry.
--   tertiary_waitlist_offers gains accepted/declined/expired, responded_at, response_intent_id and
--   responded_by. "At most one current offer per released seat" becomes a partial unique index over
--   the current statuses (offered, notification_pending, accepted), so a declined or expired offer
--   is retained as history and the seat can be re-offered; a learner is offered a release once.
--   tertiary_waitlist_positions gains accepted and declined; an expired offer's position returns to
--   waiting at its own rank.
-- All tables keep RLS enabled with a static deny-direct policy (backend service_role only).
BEGIN;

-- ---------------------------------------------------------------------------
-- (1) Registration aggregates: explicit flag, fee decision, partial status.
-- ---------------------------------------------------------------------------
ALTER TABLE public.tertiary_registration_aggregates
  ADD COLUMN IF NOT EXISTS all_or_none boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS fee_decision varchar(32) NOT NULL DEFAULT 'no_approved_fee_policy';

ALTER TABLE public.tertiary_registration_aggregates
  DROP CONSTRAINT IF EXISTS tertiary_registration_aggregates_status_check;
ALTER TABLE public.tertiary_registration_aggregates
  ADD CONSTRAINT tertiary_registration_aggregates_status_check
  CHECK (status IN ('committed', 'partial'));

ALTER TABLE public.tertiary_registration_aggregates
  DROP CONSTRAINT IF EXISTS tertiary_registration_aggregates_fee_decision_check;
ALTER TABLE public.tertiary_registration_aggregates
  ADD CONSTRAINT tertiary_registration_aggregates_fee_decision_check
  CHECK (fee_decision IN ('no_approved_fee_policy', 'not_required', 'obligation_recorded'));

-- An all-or-none aggregate is never partial.
ALTER TABLE public.tertiary_registration_aggregates
  DROP CONSTRAINT IF EXISTS tertiary_registration_aggregates_partial_check;
ALTER TABLE public.tertiary_registration_aggregates
  ADD CONSTRAINT tertiary_registration_aggregates_partial_check
  CHECK (NOT (all_or_none AND status = 'partial'));

-- Same-scope composite key so children are pinned to the aggregate's tenant AND leaf school.
ALTER TABLE public.tertiary_registration_aggregates
  DROP CONSTRAINT IF EXISTS tertiary_registration_aggregates_id_scope_key;
ALTER TABLE public.tertiary_registration_aggregates
  ADD CONSTRAINT tertiary_registration_aggregates_id_scope_key UNIQUE (id, tenant_id, organization_id);

-- Same-scope composite key on offerings (organization_id is nullable on legacy rows; a NULL never matches).
ALTER TABLE public.course_offerings
  DROP CONSTRAINT IF EXISTS course_offerings_id_scope_key;
ALTER TABLE public.course_offerings
  ADD CONSTRAINT course_offerings_id_scope_key UNIQUE (id, tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.tertiary_registration_course_outcomes (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  aggregate_id     uuid NOT NULL,
  offering_id      uuid NOT NULL,
  outcome          varchar(16) NOT NULL CHECK (outcome IN ('committed', 'not_committed')),
  reason           varchar(32) CHECK (reason IS NULL OR reason IN ('capacity_full', 'committed_nothing')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_registration_course_outcomes_reason_check
    CHECK ((outcome = 'committed') = (reason IS NULL)),
  CONSTRAINT tertiary_registration_course_outcomes_aggregate_fk
    FOREIGN KEY (aggregate_id, tenant_id, organization_id)
    REFERENCES public.tertiary_registration_aggregates(id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT tertiary_registration_course_outcomes_offering_fk
    FOREIGN KEY (offering_id, tenant_id, organization_id)
    REFERENCES public.course_offerings(id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_registration_course_outcomes_aggregate_offering_key UNIQUE (aggregate_id, offering_id)
);

CREATE INDEX IF NOT EXISTS idx_tertiary_course_outcomes_scope_aggregate
  ON public.tertiary_registration_course_outcomes (tenant_id, organization_id, aggregate_id);

CREATE TABLE IF NOT EXISTS public.tertiary_registration_fee_obligations (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  aggregate_id       uuid NOT NULL,
  offering_id        uuid NOT NULL,
  student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  fee_policy_key     varchar(64) NOT NULL CHECK (btrim(fee_policy_key) <> ''),
  fee_policy_version integer NOT NULL CHECK (fee_policy_version >= 1),
  amount             numeric(15, 3) NOT NULL CHECK (amount > 0),
  currency           char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  status             varchar(16) NOT NULL DEFAULT 'conditional' CHECK (status IN ('conditional')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_registration_fee_obligations_aggregate_fk
    FOREIGN KEY (aggregate_id, tenant_id, organization_id)
    REFERENCES public.tertiary_registration_aggregates(id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT tertiary_registration_fee_obligations_offering_fk
    FOREIGN KEY (offering_id, tenant_id, organization_id)
    REFERENCES public.course_offerings(id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_registration_fee_obligations_aggregate_offering_key UNIQUE (aggregate_id, offering_id)
);

CREATE INDEX IF NOT EXISTS idx_tertiary_fee_obligations_scope_aggregate
  ON public.tertiary_registration_fee_obligations (tenant_id, organization_id, aggregate_id);

ALTER TABLE public.tertiary_registration_course_outcomes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_registration_course_outcomes_deny_direct ON public.tertiary_registration_course_outcomes;
CREATE POLICY tertiary_registration_course_outcomes_deny_direct ON public.tertiary_registration_course_outcomes
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_registration_fee_obligations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_registration_fee_obligations_deny_direct ON public.tertiary_registration_fee_obligations;
CREATE POLICY tertiary_registration_fee_obligations_deny_direct ON public.tertiary_registration_fee_obligations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- (2) Waitlist offer response and expiry.
-- ---------------------------------------------------------------------------
ALTER TABLE public.tertiary_waitlist_offers
  ADD COLUMN IF NOT EXISTS responded_at timestamptz,
  ADD COLUMN IF NOT EXISTS response_intent_id varchar(128),
  ADD COLUMN IF NOT EXISTS responded_by uuid;

ALTER TABLE public.tertiary_waitlist_offers
  DROP CONSTRAINT IF EXISTS tertiary_waitlist_offers_status_check;
ALTER TABLE public.tertiary_waitlist_offers
  ADD CONSTRAINT tertiary_waitlist_offers_status_check
  CHECK (status IN ('offered', 'notification_pending', 'accepted', 'declined', 'expired'));

ALTER TABLE public.tertiary_waitlist_offers
  DROP CONSTRAINT IF EXISTS tertiary_waitlist_offers_response_check;
ALTER TABLE public.tertiary_waitlist_offers
  ADD CONSTRAINT tertiary_waitlist_offers_response_check
  CHECK (
    (status IN ('offered', 'notification_pending')
      AND responded_at IS NULL AND response_intent_id IS NULL AND responded_by IS NULL)
    OR
    (status IN ('accepted', 'declined', 'expired')
      AND responded_at IS NOT NULL AND response_intent_id IS NOT NULL
      AND btrim(response_intent_id) <> '' AND responded_by IS NOT NULL)
  );

ALTER TABLE public.tertiary_waitlist_offers
  DROP CONSTRAINT IF EXISTS tertiary_waitlist_offers_response_intent_key;
ALTER TABLE public.tertiary_waitlist_offers
  ADD CONSTRAINT tertiary_waitlist_offers_response_intent_key UNIQUE (tenant_id, response_intent_id);

-- One offer per learner per released seat, across history.
ALTER TABLE public.tertiary_waitlist_offers
  DROP CONSTRAINT IF EXISTS tertiary_waitlist_offers_release_student_key;
ALTER TABLE public.tertiary_waitlist_offers
  ADD CONSTRAINT tertiary_waitlist_offers_release_student_key UNIQUE (tenant_id, release_id, student_id);

-- At most one CURRENT offer per released seat (replaces the all-history unique key).
ALTER TABLE public.tertiary_waitlist_offers
  DROP CONSTRAINT IF EXISTS tertiary_waitlist_offers_release_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_tertiary_waitlist_offers_current_release
  ON public.tertiary_waitlist_offers (tenant_id, release_id)
  WHERE status IN ('offered', 'notification_pending', 'accepted');

CREATE INDEX IF NOT EXISTS idx_tertiary_waitlist_offers_scope_offering
  ON public.tertiary_waitlist_offers (tenant_id, organization_id, offering_id);

ALTER TABLE public.tertiary_waitlist_positions
  DROP CONSTRAINT IF EXISTS tertiary_waitlist_positions_status_check;
ALTER TABLE public.tertiary_waitlist_positions
  ADD CONSTRAINT tertiary_waitlist_positions_status_check
  CHECK (status IN ('waiting', 'offered', 'accepted', 'declined'));

-- RLS stays enabled with the static deny-direct policies from 20261110173813 (restated, idempotent).
ALTER TABLE public.tertiary_waitlist_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tertiary_waitlist_positions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_waitlist_offers_deny_direct ON public.tertiary_waitlist_offers;
CREATE POLICY tertiary_waitlist_offers_deny_direct ON public.tertiary_waitlist_offers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS tertiary_waitlist_positions_deny_direct ON public.tertiary_waitlist_positions;
CREATE POLICY tertiary_waitlist_positions_deny_direct ON public.tertiary_waitlist_positions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

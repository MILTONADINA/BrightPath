-- FR-002 / US-60.2 (feature 60, conduct and due process).
-- Independent review of an emergency protective measure: continue, extend or
-- end. A review is its own append-only record; the measure row is never
-- rewritten, so the current state of a measure is derived from its latest
-- review. The reviewer must differ from the measure author (created_by) and
-- from its named safety authority (enforced below by a trigger, because a CHECK
-- cannot read the measure row). An ended measure cannot be reviewed again.
-- Extend carries a new review-by and expiry; continue and end carry neither.
-- The protective action itself is never changed by a review, so it stays the
-- least restrictive approved action recorded on the measure.
-- Replays are keyed by (tenant_id, intent_id).
BEGIN;

-- Same-tenant, same-school composite key the review rows reference.
CREATE UNIQUE INDEX IF NOT EXISTS conduct_protective_measures_scope_key
  ON public.conduct_protective_measures (id, tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.conduct_measure_reviews (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  measure_id       uuid NOT NULL,
  intent_id        uuid NOT NULL,
  request_digest   text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  decision         text NOT NULL CHECK (decision IN ('continue', 'extend', 'end')),
  reason_code      text NOT NULL CHECK (reason_code ~ '^[a-z0-9_]+$'),
  new_review_by    timestamptz,
  new_expires_at   timestamptz,
  reviewer_id      uuid NOT NULL,
  reviewed_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_measure_reviews_measure_scope_fk
    FOREIGN KEY (measure_id, tenant_id, organization_id)
    REFERENCES public.conduct_protective_measures (id, tenant_id, organization_id)
    ON DELETE CASCADE,
  CONSTRAINT conduct_measure_reviews_intent_key UNIQUE (tenant_id, intent_id),
  -- Extend needs both new instants in order and after the review; the other
  -- decisions carry neither.
  CONSTRAINT conduct_measure_reviews_extend_window CHECK (
    (decision = 'extend'
      AND new_review_by IS NOT NULL
      AND new_expires_at IS NOT NULL
      AND reviewed_at < new_review_by
      AND new_review_by < new_expires_at)
    OR (decision <> 'extend'
      AND new_review_by IS NULL
      AND new_expires_at IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_conduct_measure_reviews_measure
  ON public.conduct_measure_reviews (tenant_id, organization_id, measure_id, reviewed_at DESC);

-- Independence and end-state guard. The measure row is locked (SELECT ...
-- FOR UPDATE takes a row lock only; it fires no UPDATE trigger) so two
-- concurrent reviews of one measure serialize and a review after an 'end'
-- is refused.
CREATE OR REPLACE FUNCTION public.conduct_measure_reviews_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_created_by uuid;
  v_authority uuid;
BEGIN
  SELECT m.created_by, m.safety_authority_id
    INTO v_created_by, v_authority
    FROM public.conduct_protective_measures m
   WHERE m.id = NEW.measure_id
     AND m.tenant_id = NEW.tenant_id
     AND m.organization_id = NEW.organization_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'conduct measure review references no measure in scope'
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NEW.reviewer_id = v_created_by OR NEW.reviewer_id = v_authority THEN
    RAISE EXCEPTION 'conduct measure reviewer must be independent of the measure'
      USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.conduct_measure_reviews r
     WHERE r.tenant_id = NEW.tenant_id
       AND r.measure_id = NEW.measure_id
       AND r.decision = 'end'
  ) THEN
    RAISE EXCEPTION 'conduct measure has ended and cannot be reviewed'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS conduct_measure_reviews_guard ON public.conduct_measure_reviews;
CREATE TRIGGER conduct_measure_reviews_guard
  BEFORE INSERT ON public.conduct_measure_reviews
  FOR EACH ROW EXECUTE FUNCTION public.conduct_measure_reviews_guard();

-- Append-only: a review is an official safety fact and cannot be rewritten.
CREATE OR REPLACE FUNCTION public.conduct_measure_reviews_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'conduct measure reviews are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_measure_reviews_append_only ON public.conduct_measure_reviews;
CREATE TRIGGER conduct_measure_reviews_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_measure_reviews
  FOR EACH ROW EXECUTE FUNCTION public.conduct_measure_reviews_append_only();

-- The conflict register gains the independent protective-measure reviewer role,
-- in the same closed set.
ALTER TABLE public.conduct_conflict_checks
  DROP CONSTRAINT IF EXISTS conduct_conflict_checks_role_check;
ALTER TABLE public.conduct_conflict_checks
  ADD CONSTRAINT conduct_conflict_checks_role_check CHECK (role IN (
    'investigator', 'decision_maker', 'appeal_reviewer', 'executor',
    'protective_reviewer'));

-- The NestJS backend (service_role) is the only reader and writer; it predicates
-- every query on tenant and school.
ALTER TABLE public.conduct_measure_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_measure_reviews_deny_direct ON public.conduct_measure_reviews;
CREATE POLICY conduct_measure_reviews_deny_direct ON public.conduct_measure_reviews
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;

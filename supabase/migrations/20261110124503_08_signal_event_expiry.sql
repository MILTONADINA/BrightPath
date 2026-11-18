-- Feature 08 US-08.4 (BP-BLUEPRINT-0157-R01-AC-001, FR-004): operational
-- signal events expire on the data-class schedule their approved inventory
-- selected (retention_days), never on a fixed default.
-- Closed catalogue class CONTROL_PLANE (see 20261110182846_08_cohort_profiles.sql):
-- platform scope, server-derived, service_role only; RLS and the deny-direct
-- policy on this table are unchanged.
--
-- An event without a recorded expiry is treated as already expired (the
-- 'epoch' default below applies only to rows that predate this migration and
-- is dropped immediately), so an unknown expiry is never retained or served.

ALTER TABLE public.operational_signal_events
  ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT 'epoch';

ALTER TABLE public.operational_signal_events
  ALTER COLUMN expires_at DROP DEFAULT;

CREATE INDEX IF NOT EXISTS idx_operational_signal_events_expires
  ON public.operational_signal_events (expires_at);

-- Events stay append-only, except that a row whose expiry has passed may be
-- deleted by the retention purge. Updates remain refused.
CREATE OR REPLACE FUNCTION public.operational_signal_events_retention_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.expires_at <= now() THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'operational signal events are append-only until expiry'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

REVOKE ALL ON FUNCTION public.operational_signal_events_retention_guard() FROM PUBLIC;

DROP TRIGGER IF EXISTS operational_signal_events_append_only ON public.operational_signal_events;
CREATE TRIGGER operational_signal_events_append_only
  BEFORE UPDATE OR DELETE ON public.operational_signal_events
  FOR EACH ROW EXECUTE FUNCTION public.operational_signal_events_retention_guard();

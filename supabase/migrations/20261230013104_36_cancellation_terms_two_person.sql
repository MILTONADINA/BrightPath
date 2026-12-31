-- Feature 36 FR-018b: cancellation terms are drafted by one platform operator and
-- published by another; a version's terms never change after it is drafted.
-- Adds columns and one trigger to an existing table; row security, grants and the
-- no-delete guard of 20261110124517 stay. No default terms are inserted.
ALTER TABLE public.tenant_cancellation_policies
  ADD COLUMN IF NOT EXISTS drafted_by uuid,
  ADD COLUMN IF NOT EXISTS intent_id varchar(128),
  ADD COLUMN IF NOT EXISTS request_digest varchar(64);

CREATE UNIQUE INDEX IF NOT EXISTS tenant_cancellation_policies_intent_key
  ON public.tenant_cancellation_policies (tenant_id, intent_id);

ALTER TABLE public.tenant_cancellation_policies
  ADD CONSTRAINT tenant_cancellation_policies_two_person
  CHECK (drafted_by IS NULL OR approved_by IS NULL OR approved_by <> drafted_by);

CREATE OR REPLACE FUNCTION public.tenant_cancellation_policies_terms_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.notice_period_days IS DISTINCT FROM OLD.notice_period_days
     OR NEW.appeal_period_days IS DISTINCT FROM OLD.appeal_period_days
     OR NEW.reactivation_window_days IS DISTINCT FROM OLD.reactivation_window_days
     OR NEW.retained_paths IS DISTINCT FROM OLD.retained_paths
     OR NEW.source_ref IS DISTINCT FROM OLD.source_ref
     OR NEW.drafted_by IS DISTINCT FROM OLD.drafted_by
     OR (OLD.state <> 'draft' AND (
       NEW.valid_from IS DISTINCT FROM OLD.valid_from
       OR NEW.approved_by IS DISTINCT FROM OLD.approved_by
       OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
       OR NEW.state = 'draft')) THEN
    RAISE EXCEPTION 'cancellation terms versions are append-only';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tenant_cancellation_policies_terms_guard
  ON public.tenant_cancellation_policies;
CREATE TRIGGER tenant_cancellation_policies_terms_guard
  BEFORE UPDATE ON public.tenant_cancellation_policies
  FOR EACH ROW EXECUTE FUNCTION public.tenant_cancellation_policies_terms_guard();

-- Feature 49: one stored intent per person act (chapter approval, metric
-- withdrawal, metric kill switch). Append-only, no client role reads or writes.
-- Additive: reversal drops the table (export rows first).
BEGIN;

CREATE TABLE IF NOT EXISTS public.alumni_outcome_act_intents (
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  intent_id       uuid NOT NULL,
  actor_id        uuid NOT NULL,
  act             varchar(40) NOT NULL
    CHECK (act IN ('CHAPTER_APPROVE', 'METRIC_WITHDRAW', 'METRIC_KILL_SWITCH')),
  request_digest  varchar(64) NOT NULL,
  result_id       uuid NOT NULL,
  result_version  integer NOT NULL DEFAULT 0 CHECK (result_version >= 0),
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, intent_id)
);

DROP TRIGGER IF EXISTS alumni_outcome_act_intents_append_only ON public.alumni_outcome_act_intents;
CREATE TRIGGER alumni_outcome_act_intents_append_only BEFORE UPDATE OR DELETE
  ON public.alumni_outcome_act_intents
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS alumni_outcome_act_intents_no_truncate ON public.alumni_outcome_act_intents;
CREATE TRIGGER alumni_outcome_act_intents_no_truncate BEFORE TRUNCATE
  ON public.alumni_outcome_act_intents
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

ALTER TABLE public.alumni_outcome_act_intents ENABLE ROW LEVEL SECURITY;
CREATE POLICY alumni_outcome_act_intents_deny_direct ON public.alumni_outcome_act_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;

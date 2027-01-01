-- Feature 49 FR-021 (J179): the school's stored record of consent, privacy and
-- recovery evidence for one alumni journey. One person enters, another
-- verifies, and any of the three can later be ended or withdrawn. Append-only,
-- no client role reads or writes. Additive: reversal drops the three tables
-- (export rows first) and restores the previous act list.
BEGIN;

CREATE TABLE IF NOT EXISTS public.alumni_journey_records (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  journey                  varchar(50) NOT NULL CHECK (journey IN
    ('DIRECTORY', 'CONTACT', 'CONTRIBUTION', 'PAYMENT', 'CAPACITY', 'APPLICATION', 'COMMUNICATION')),
  consent_statement        varchar(500),
  privacy_statement        varchar(500),
  recovery_statement       varchar(500),
  valid_until              timestamptz NOT NULL,
  supersedes_submission_id uuid,
  record_digest            varchar(64) NOT NULL,
  entered_by               uuid NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_journey_records_author_key
    UNIQUE (tenant_id, organization_id, id, entered_by)
);

CREATE TABLE IF NOT EXISTS public.alumni_journey_record_verifications (
  record_id       uuid PRIMARY KEY,
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  entered_by      uuid NOT NULL,
  verified_by     uuid NOT NULL,
  verified_at     timestamptz NOT NULL,
  CONSTRAINT alumni_journey_record_verifications_not_self CHECK (verified_by <> entered_by),
  CONSTRAINT alumni_journey_record_verifications_record_fk
    FOREIGN KEY (tenant_id, organization_id, record_id, entered_by)
    REFERENCES public.alumni_journey_records (tenant_id, organization_id, id, entered_by)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.alumni_journey_record_endings (
  record_id       uuid NOT NULL REFERENCES public.alumni_journey_records(id) ON DELETE CASCADE,
  evidence        varchar(10) NOT NULL CHECK (evidence IN ('CONSENT', 'PRIVACY', 'RECOVERY')),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  reason          varchar(10) NOT NULL CHECK (reason IN ('ENDED', 'WITHDRAWN')),
  ended_by        uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (record_id, evidence)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['alumni_journey_records',
    'alumni_journey_record_verifications', 'alumni_journey_record_endings'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard()', t || '_append_only', t);
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_no_truncate', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard()', t || '_no_truncate', t);
  END LOOP;
END $$;

ALTER TABLE public.alumni_journey_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_journey_record_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_journey_record_endings ENABLE ROW LEVEL SECURITY;

CREATE POLICY alumni_journey_records_deny_direct ON public.alumni_journey_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY alumni_journey_record_verifications_deny_direct ON public.alumni_journey_record_verifications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY alumni_journey_record_endings_deny_direct ON public.alumni_journey_record_endings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.alumni_outcome_act_intents
  DROP CONSTRAINT IF EXISTS alumni_outcome_act_intents_act_check;
ALTER TABLE public.alumni_outcome_act_intents
  ADD CONSTRAINT alumni_outcome_act_intents_act_check CHECK (act IN (
    'CHAPTER_APPROVE', 'METRIC_WITHDRAW', 'METRIC_KILL_SWITCH',
    'JOURNEY_ENTER', 'JOURNEY_VERIFY', 'JOURNEY_END'));

COMMIT;

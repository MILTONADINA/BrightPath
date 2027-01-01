-- Feature 49 FR-019 (J177, J178): receipts our own server writes from the
-- school's recorded data. One person enters, another verifies. The third table
-- holds one intent per person act. All append-only, no client role reads or
-- writes. Additive: reversal drops the three tables (export rows first).
BEGIN;

CREATE TABLE IF NOT EXISTS public.alumni_evidence_receipts (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  family                   varchar(20) NOT NULL CHECK (family IN ('METRIC_VALUES', 'GEOGRAPHY')),
  definition_id            uuid NOT NULL,
  definition_version       integer NOT NULL CHECK (definition_version >= 1),
  supersedes_submission_id uuid,
  snapshot_at              timestamptz NOT NULL,
  reason_code              varchar(20) NOT NULL
    CHECK (reason_code IN ('FIRST_RECORD', 'CORRECTION', 'REFRESH')),
  data_digest              varchar(64) NOT NULL,
  entered_by               uuid NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_evidence_receipts_author_key
    UNIQUE (tenant_id, organization_id, id, entered_by)
);

CREATE TABLE IF NOT EXISTS public.alumni_evidence_receipt_verifications (
  receipt_id      uuid PRIMARY KEY,
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  entered_by      uuid NOT NULL,
  verified_by     uuid NOT NULL,
  verified_at     timestamptz NOT NULL,
  CONSTRAINT alumni_evidence_receipt_verifications_not_self CHECK (verified_by <> entered_by),
  CONSTRAINT alumni_evidence_receipt_verifications_receipt_fk
    FOREIGN KEY (tenant_id, organization_id, receipt_id, entered_by)
    REFERENCES public.alumni_evidence_receipts (tenant_id, organization_id, id, entered_by)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.alumni_evidence_act_intents (
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  intent_id       uuid NOT NULL,
  actor_id        uuid NOT NULL,
  act             varchar(20) NOT NULL CHECK (act IN ('ENTER', 'VERIFY', 'SUBMIT', 'PUBLISH')),
  request_digest  varchar(64) NOT NULL,
  result_id       uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, intent_id)
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['alumni_evidence_receipts',
    'alumni_evidence_receipt_verifications', 'alumni_evidence_act_intents'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_append_only', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard()', t || '_append_only', t);
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', t || '_no_truncate', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard()', t || '_no_truncate', t);
  END LOOP;
END $$;

ALTER TABLE public.alumni_evidence_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_evidence_receipt_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_evidence_act_intents ENABLE ROW LEVEL SECURITY;

CREATE POLICY alumni_evidence_receipts_deny_direct ON public.alumni_evidence_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY alumni_evidence_receipt_verifications_deny_direct ON public.alumni_evidence_receipt_verifications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY alumni_evidence_act_intents_deny_direct ON public.alumni_evidence_act_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;

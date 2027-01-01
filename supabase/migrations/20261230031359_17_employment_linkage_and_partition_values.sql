-- Feature 17: typed partition values and two-person linking of two staff records of one person.
--   Forward only. Reversal is a new migration that drops the columns and the two tables added here
--   and restores the previous hr_linkages kind check.

-- Partition values are typed columns. The old encrypted payload stays readable and is no longer required.
ALTER TABLE public.hr_partition_contact
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS phone varchar(40),
  ADD COLUMN IF NOT EXISTS address_line varchar(200),
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;
ALTER TABLE public.hr_partition_identity
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS document_type varchar(20)
    CHECK (document_type IN ('national_id', 'passport', 'work_permit')),
  ADD COLUMN IF NOT EXISTS document_number_ciphertext text,
  ADD COLUMN IF NOT EXISTS expires_on date,
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;
ALTER TABLE public.hr_partition_safeguarding
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS check_outcome varchar(20)
    CHECK (check_outcome IN ('clear', 'not_clear', 'pending')),
  ADD COLUMN IF NOT EXISTS checked_on date,
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;
ALTER TABLE public.hr_partition_qualifications
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS title varchar(200),
  ADD COLUMN IF NOT EXISTS awarded_on date,
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;
ALTER TABLE public.hr_partition_health
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS accommodation_ciphertext text,
  ADD COLUMN IF NOT EXISTS review_on date,
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;
ALTER TABLE public.hr_partition_conduct
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS record_kind varchar(20)
    CHECK (record_kind IN ('commendation', 'warning', 'grievance')),
  ADD COLUMN IF NOT EXISTS occurred_on date,
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;
ALTER TABLE public.hr_partition_performance
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS rating varchar(20)
    CHECK (rating IN ('below', 'meets', 'exceeds')),
  ADD COLUMN IF NOT EXISTS reviewed_on date,
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;
ALTER TABLE public.hr_partition_compensation
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS currency char(3) CHECK (currency ~ '^[A-Z]{3}$'),
  ADD COLUMN IF NOT EXISTS pay_amount_minor bigint CHECK (pay_amount_minor >= 0),
  ADD COLUMN IF NOT EXISTS pay_period varchar(10)
    CHECK (pay_period IN ('month', 'week', 'day', 'hour')),
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;
ALTER TABLE public.hr_partition_bank_tax
  ALTER COLUMN payload_ciphertext DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS bank_name varchar(120),
  ADD COLUMN IF NOT EXISTS account_number_ciphertext text,
  ADD COLUMN IF NOT EXISTS tax_number_ciphertext text,
  ADD COLUMN IF NOT EXISTS actor_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_contact_intent_key ON public.hr_partition_contact (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_identity_intent_key ON public.hr_partition_identity (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_safeguarding_intent_key ON public.hr_partition_safeguarding (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_qualifications_intent_key ON public.hr_partition_qualifications (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_health_intent_key ON public.hr_partition_health (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_conduct_intent_key ON public.hr_partition_conduct (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_performance_intent_key ON public.hr_partition_performance (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_compensation_intent_key ON public.hr_partition_compensation (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS hr_partition_bank_tax_intent_key ON public.hr_partition_bank_tax (tenant_id, intent_id);

ALTER TABLE public.hr_linkages DROP CONSTRAINT IF EXISTS hr_linkages_kind_check;
ALTER TABLE public.hr_linkages ADD CONSTRAINT hr_linkages_kind_check
  CHECK (kind IN ('person_account', 'person_employment', 'employment_payee', 'same_person'));

CREATE TABLE IF NOT EXISTS public.hr_linkage_proposals (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  left_staff_id   uuid NOT NULL,
  right_staff_id  uuid NOT NULL,
  proof_class     varchar(40) NOT NULL
    CHECK (proof_class IN ('identity_document_seen', 'school_records_compared', 'person_confirmed')),
  version         integer NOT NULL CHECK (version >= 1),
  authors         uuid[] NOT NULL CHECK (cardinality(authors) >= 1),
  state           varchar(10) NOT NULL CHECK (state IN ('proposed', 'confirmed')),
  confirmed_by    uuid,
  linkage_id      uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_linkage_proposals_pair_order CHECK (left_staff_id < right_staff_id),
  CONSTRAINT hr_linkage_proposals_distinct_confirmer CHECK (confirmed_by IS NULL OR confirmed_by <> ALL (authors)),
  CONSTRAINT hr_linkage_proposals_pair_key UNIQUE (tenant_id, organization_id, left_staff_id, right_staff_id)
);

CREATE TABLE IF NOT EXISTS public.hr_linkage_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id       uuid NOT NULL,
  actor_id        uuid NOT NULL,
  act             varchar(10) NOT NULL CHECK (act IN ('propose', 'confirm')),
  content         varchar(200) NOT NULL,
  proposal_id     uuid NOT NULL,
  version         integer NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_linkage_intents_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.hr_linkage_proposals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_linkage_proposals_deny_direct ON public.hr_linkage_proposals;
CREATE POLICY hr_linkage_proposals_deny_direct ON public.hr_linkage_proposals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.hr_linkage_proposals FROM anon, authenticated;
ALTER TABLE public.hr_linkage_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_linkage_intents_deny_direct ON public.hr_linkage_intents;
CREATE POLICY hr_linkage_intents_deny_direct ON public.hr_linkage_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.hr_linkage_intents FROM anon, authenticated;

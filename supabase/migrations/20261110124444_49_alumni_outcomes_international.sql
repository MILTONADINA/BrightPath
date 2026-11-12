-- BP-BLUEPRINT-0726-001 .. 0733-001 (feature 49: alumni outcomes, geography,
-- mobile and international claims). Expand-only and non-activating (FR-016):
--   * metric definitions and values with completeness (FR-001, FR-002),
--   * frozen outcome cohorts, no person ids (FR-003, FR-004),
--   * coarse geography projection, chapters needing approval (FR-005, FR-006),
--   * versioned regulator submissions and retained correction receipts (FR-010),
--   * journey evidence records (FR-007, FR-013),
--   * wire prerequisites and denied/indeterminate wire attempts (FR-008, FR-009),
--   * report reads for differencing detection (FR-017).
-- Every table carries tenant_id and the ADR-006 leaf organization_id with
-- composite same-tenant foreign keys where rows reference each other; RLS is
-- on with no direct client access. The NestJS backend (service_role) is the
-- only reader and writer and predicates every query on tenant and school.
BEGIN;

CREATE TABLE IF NOT EXISTS public.alumni_metric_definitions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name                  varchar(200) NOT NULL CHECK (btrim(name) <> ''),
  event_inventory_ref   varchar(200),
  purpose               varchar(500),
  legal_basis_ref       varchar(200),
  population            varchar(500),
  denominator_rule      varchar(500),
  nonresponse_rule      varchar(500),
  effective_window      varchar(200),
  retention             varchar(200),
  min_cohort            integer CHECK (min_cohort IS NULL OR min_cohort >= 10),
  access_rule           varchar(500),
  correction_route      varchar(200),
  kill_switch_owner_ref varchar(200),
  kill_switch_engaged   boolean NOT NULL DEFAULT false,
  state                 varchar(20) NOT NULL CHECK (state IN ('ACTIVE', 'WITHDRAWN')),
  version               integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  withdrawn_at          timestamptz,
  withdrawal_reason     varchar(50),
  correction_ref        varchar(200),
  intent_id             uuid NOT NULL,
  request_digest        varchar(64) NOT NULL,
  created_by            uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_metric_definitions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_metric_definitions_id_tenant_key UNIQUE (id, tenant_id),
  -- FR-001: an ACTIVE definition binds every element.
  CONSTRAINT alumni_metric_definitions_active_complete CHECK (
    state <> 'ACTIVE' OR (
      event_inventory_ref IS NOT NULL AND purpose IS NOT NULL AND
      legal_basis_ref IS NOT NULL AND population IS NOT NULL AND
      denominator_rule IS NOT NULL AND nonresponse_rule IS NOT NULL AND
      effective_window IS NOT NULL AND retention IS NOT NULL AND
      min_cohort IS NOT NULL AND access_rule IS NOT NULL AND
      correction_route IS NOT NULL AND kill_switch_owner_ref IS NOT NULL
    )
  ),
  CONSTRAINT alumni_metric_definitions_withdrawn CHECK (
    state <> 'WITHDRAWN' OR (withdrawn_at IS NOT NULL AND correction_ref IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_alumni_metric_definitions_leaf
  ON public.alumni_metric_definitions (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_metric_values (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  metric_id                uuid NOT NULL,
  as_of                    timestamptz NOT NULL,
  cohort_digest            varchar(64) NOT NULL,
  numerator                numeric(20, 4),
  denominator              numeric(20, 4),
  nonresponse_count        integer CHECK (nonresponse_count IS NULL OR nonresponse_count >= 0),
  cohort_size              integer NOT NULL CHECK (cohort_size >= 0),
  completeness             varchar(20) NOT NULL
    CHECK (completeness IN ('NOT_MEASURED', 'INCOMPLETE', 'COMPLETE')),
  suppressed               boolean NOT NULL DEFAULT true,
  source_evidence_ref      varchar(200),
  nonresponse_evidence_ref varchar(200),
  provenance               varchar(500),
  created_at               timestamptz NOT NULL DEFAULT now(),
  -- FR-002: COMPLETE requires denominator, nonresponse and both evidence refs.
  CONSTRAINT alumni_metric_values_complete CHECK (
    completeness <> 'COMPLETE' OR (
      denominator IS NOT NULL AND nonresponse_count IS NOT NULL AND
      source_evidence_ref IS NOT NULL AND nonresponse_evidence_ref IS NOT NULL
    )
  ),
  CONSTRAINT alumni_metric_values_definition_fk
    FOREIGN KEY (metric_id, tenant_id)
    REFERENCES public.alumni_metric_definitions (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_alumni_metric_values_latest
  ON public.alumni_metric_values (tenant_id, organization_id, metric_id, as_of DESC);

CREATE TABLE IF NOT EXISTS public.alumni_outcome_cohorts (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  purpose              varchar(20) NOT NULL CHECK (purpose IN ('RESEARCH', 'REGULATORY')),
  period_start         date NOT NULL,
  period_end           date NOT NULL,
  graduation_year_from integer NOT NULL,
  graduation_year_to   integer NOT NULL,
  provenance_ref       varchar(200) NOT NULL CHECK (btrim(provenance_ref) <> ''),
  selection_bias_note  varchar(1000) NOT NULL CHECK (btrim(selection_bias_note) <> ''),
  row_count            integer NOT NULL CHECK (row_count >= 0),
  member_digest        varchar(64) NOT NULL,
  intent_id            uuid NOT NULL,
  request_digest       varchar(64) NOT NULL,
  created_by           uuid NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_outcome_cohorts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_outcome_cohorts_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT alumni_outcome_cohorts_period CHECK (period_end >= period_start),
  CONSTRAINT alumni_outcome_cohorts_years CHECK (graduation_year_to >= graduation_year_from)
);
CREATE INDEX IF NOT EXISTS idx_alumni_outcome_cohorts_leaf
  ON public.alumni_outcome_cohorts (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_geography_projection (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  level           varchar(10) NOT NULL CHECK (level IN ('COUNTRY', 'REGION')),
  consent_level   varchar(10) NOT NULL CHECK (consent_level IN ('COUNTRY', 'REGION')),
  region_code     varchar(20) NOT NULL,
  filter_key      varchar(100) NOT NULL DEFAULT '',
  count           integer NOT NULL CHECK (count >= 0),
  as_of           timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- FR-005: a projection is never finer than the consent it came from.
  CONSTRAINT alumni_geography_projection_consent CHECK (
    level = 'COUNTRY' OR consent_level = 'REGION'
  ),
  CONSTRAINT alumni_geography_projection_cell_key
    UNIQUE (tenant_id, organization_id, level, filter_key, region_code, as_of)
);

CREATE TABLE IF NOT EXISTS public.alumni_chapters (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name              varchar(200) NOT NULL CHECK (btrim(name) <> ''),
  region_level      varchar(10) NOT NULL CHECK (region_level IN ('COUNTRY', 'REGION')),
  region_code       varchar(20) NOT NULL,
  international     boolean NOT NULL DEFAULT false,
  purpose_grant_ref varchar(200) NOT NULL CHECK (btrim(purpose_grant_ref) <> ''),
  cohort_grant_ref  varchar(200) NOT NULL CHECK (btrim(cohort_grant_ref) <> ''),
  approval_ref      varchar(200),
  approved_by       uuid,
  approved_at       timestamptz,
  state             varchar(20) NOT NULL CHECK (state IN ('PENDING_APPROVAL', 'APPROVED')),
  intent_id         uuid NOT NULL,
  request_digest    varchar(64) NOT NULL,
  created_by        uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_chapters_intent_key UNIQUE (tenant_id, intent_id),
  -- FR-006: approval is a separate act by someone other than the creator.
  CONSTRAINT alumni_chapters_approval CHECK (
    state <> 'APPROVED' OR (
      approval_ref IS NOT NULL AND approved_by IS NOT NULL AND
      approved_at IS NOT NULL AND approved_by <> created_by
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_alumni_chapters_leaf
  ON public.alumni_chapters (tenant_id, organization_id, id);

CREATE TABLE IF NOT EXISTS public.alumni_regulator_submissions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  regulator       varchar(50) NOT NULL,
  schema_version  varchar(50) NOT NULL,
  authority_ref   varchar(200) NOT NULL CHECK (btrim(authority_ref) <> ''),
  cohort_id       uuid NOT NULL,
  dataset_digest  varchar(64) NOT NULL,
  state           varchar(20) NOT NULL CHECK (state IN ('PREPARED', 'SUBMITTED', 'ACCEPTED', 'REJECTED')),
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  submitted_by    uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_regulator_submissions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_regulator_submissions_dataset_key
    UNIQUE (tenant_id, organization_id, regulator, schema_version, dataset_digest),
  CONSTRAINT alumni_regulator_submissions_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT alumni_regulator_submissions_cohort_fk
    FOREIGN KEY (cohort_id, tenant_id)
    REFERENCES public.alumni_outcome_cohorts (id, tenant_id)
);

CREATE TABLE IF NOT EXISTS public.alumni_regulator_correction_receipts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  submission_id     uuid NOT NULL,
  reason_code       varchar(50) NOT NULL,
  receipt_ref       varchar(200) NOT NULL CHECK (btrim(receipt_ref) <> ''),
  correction_digest varchar(64) NOT NULL,
  intent_id         uuid NOT NULL,
  request_digest    varchar(64) NOT NULL,
  created_by        uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_regulator_correction_receipts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_regulator_correction_receipts_submission_fk
    FOREIGN KEY (submission_id, tenant_id)
    REFERENCES public.alumni_regulator_submissions (id, tenant_id)
);
CREATE INDEX IF NOT EXISTS idx_alumni_regulator_corrections_submission
  ON public.alumni_regulator_correction_receipts (tenant_id, organization_id, submission_id);

CREATE TABLE IF NOT EXISTS public.alumni_journey_evidence (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  journey                varchar(50) NOT NULL,
  surface                varchar(20) NOT NULL,
  mode                   varchar(20) NOT NULL CHECK (mode IN ('CONNECTED_ONLY', 'SIGNED_CACHE')),
  admitted_in_profile    varchar(100),
  provider_evidence_refs varchar(200)[] NOT NULL DEFAULT '{}',
  merchant_evidence_ref  varchar(200),
  consent_evidence_ref   varchar(200),
  privacy_evidence_ref   varchar(200),
  recovery_evidence_ref  varchar(200),
  cache_max_age_seconds  integer CHECK (cache_max_age_seconds IS NULL OR cache_max_age_seconds > 0),
  cache_signature_ref    varchar(200),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_alumni_journey_evidence_leaf
  ON public.alumni_journey_evidence (tenant_id, organization_id, id);

CREATE TABLE IF NOT EXISTS public.alumni_wire_prerequisites (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id             uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  country_code                varchar(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  currency                    varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  account_ownership_ref       varchar(200),
  compliance_ref              varchar(200),
  fees_fx_ref                 varchar(200),
  callback_reconciliation_ref varchar(200),
  refund_recovery_ref         varchar(200),
  verified_at                 timestamptz,
  valid_until                 timestamptz,
  created_at                  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_alumni_wire_prerequisites_lookup
  ON public.alumni_wire_prerequisites (tenant_id, organization_id, country_code, currency);

CREATE TABLE IF NOT EXISTS public.alumni_wire_attempts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  intent_id          uuid NOT NULL,
  request_digest     varchar(64) NOT NULL,
  country_code       varchar(8) NOT NULL,
  currency           varchar(8) NOT NULL,
  amount_minor       numeric(20, 0) NOT NULL CHECK (amount_minor > 0),
  state              varchar(20) NOT NULL
    CHECK (state IN ('DENIED', 'INDETERMINATE', 'SETTLED', 'FAILED')),
  denial_reasons     varchar(80)[] NOT NULL DEFAULT '{}',
  reconciliation_ref varchar(200),
  created_by         uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_wire_attempts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_wire_attempts_indeterminate_reconcilable CHECK (
    state <> 'INDETERMINATE' OR reconciliation_ref IS NOT NULL
  )
);

CREATE TABLE IF NOT EXISTS public.alumni_report_reads (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  principal_id    uuid NOT NULL,
  report_class    varchar(20) NOT NULL CHECK (report_class IN ('EMPLOYMENT', 'GEOGRAPHY')),
  base_digest     varchar(64) NOT NULL,
  filter_digest   varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_alumni_report_reads_principal_window
  ON public.alumni_report_reads
  (tenant_id, organization_id, principal_id, report_class, base_digest, created_at DESC);

-- RLS on; no direct client access (backend service_role only).
ALTER TABLE public.alumni_metric_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_metric_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_outcome_cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_geography_projection ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_regulator_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_regulator_correction_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_journey_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_wire_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_wire_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_report_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alumni_metric_definitions_deny_direct ON public.alumni_metric_definitions;
CREATE POLICY alumni_metric_definitions_deny_direct ON public.alumni_metric_definitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_metric_values_deny_direct ON public.alumni_metric_values;
CREATE POLICY alumni_metric_values_deny_direct ON public.alumni_metric_values
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_outcome_cohorts_deny_direct ON public.alumni_outcome_cohorts;
CREATE POLICY alumni_outcome_cohorts_deny_direct ON public.alumni_outcome_cohorts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_geography_projection_deny_direct ON public.alumni_geography_projection;
CREATE POLICY alumni_geography_projection_deny_direct ON public.alumni_geography_projection
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_chapters_deny_direct ON public.alumni_chapters;
CREATE POLICY alumni_chapters_deny_direct ON public.alumni_chapters
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_regulator_submissions_deny_direct ON public.alumni_regulator_submissions;
CREATE POLICY alumni_regulator_submissions_deny_direct ON public.alumni_regulator_submissions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_regulator_correction_receipts_deny_direct ON public.alumni_regulator_correction_receipts;
CREATE POLICY alumni_regulator_correction_receipts_deny_direct ON public.alumni_regulator_correction_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_journey_evidence_deny_direct ON public.alumni_journey_evidence;
CREATE POLICY alumni_journey_evidence_deny_direct ON public.alumni_journey_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_wire_prerequisites_deny_direct ON public.alumni_wire_prerequisites;
CREATE POLICY alumni_wire_prerequisites_deny_direct ON public.alumni_wire_prerequisites
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_wire_attempts_deny_direct ON public.alumni_wire_attempts;
CREATE POLICY alumni_wire_attempts_deny_direct ON public.alumni_wire_attempts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS alumni_report_reads_deny_direct ON public.alumni_report_reads;
CREATE POLICY alumni_report_reads_deny_direct ON public.alumni_report_reads
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;

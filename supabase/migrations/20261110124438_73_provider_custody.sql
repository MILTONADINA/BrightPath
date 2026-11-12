-- feature-17 BPA-EMPLOYMENT-RELATIONSHIPS (BP-EMPLOYMENT-TERMS-001,
-- BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001, BP-EMPLOYMENT-DATA-PURPOSE-001,
-- BP-EMPLOYMENT-IDENTITY-LINK-001). Every table is tenant + leaf scoped, RLS on,
-- and denies direct anon/authenticated access: NestJS is the only path. No row
-- here is a role grant; nothing in this migration touches user_roles or staff.
BEGIN;

CREATE TABLE IF NOT EXISTS public.hr_employments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id           uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  status             varchar(20) NOT NULL CHECK (status IN ('active', 'ended')),
  effective_from     date NOT NULL,
  effective_to       date,
  current_version    integer NOT NULL CHECK (current_version >= 1),
  current_version_id uuid,
  intent_id          uuid NOT NULL,
  created_by         uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_employments_period_check CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT hr_employments_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT hr_employments_scope_key UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX IF NOT EXISTS hr_employments_staff_idx
  ON public.hr_employments (tenant_id, organization_id, staff_id);

CREATE TABLE IF NOT EXISTS public.hr_employment_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  employment_id    uuid NOT NULL,
  version          integer NOT NULL CHECK (version >= 1),
  effective_from   date NOT NULL,
  effective_to     date,
  terms_ref        varchar(200),
  proof_class      varchar(40) NOT NULL,
  proof_issuer     varchar(200) NOT NULL CHECK (btrim(proof_issuer) <> ''),
  proof_date       date NOT NULL,
  reason           varchar(500),
  actor_id         uuid NOT NULL,
  prior_version_id uuid REFERENCES public.hr_employment_versions(id) ON DELETE RESTRICT,
  intent_id        uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_employment_versions_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT hr_employment_versions_period_check CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT hr_employment_versions_reason_check CHECK (version = 1 OR (reason IS NOT NULL AND btrim(reason) <> '')),
  CONSTRAINT hr_employment_versions_version_key UNIQUE (employment_id, version),
  CONSTRAINT hr_employment_versions_intent_key UNIQUE (tenant_id, intent_id)
);

-- Versions are append-only: no UPDATE, DELETE or TRUNCATE.
CREATE OR REPLACE FUNCTION public.bp_hr_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  RAISE EXCEPTION 'append-only table %', TG_TABLE_NAME USING ERRCODE = '42501';
END;
$fn$;

DROP TRIGGER IF EXISTS hr_employment_versions_append_only ON public.hr_employment_versions;
CREATE TRIGGER hr_employment_versions_append_only
  BEFORE UPDATE OR DELETE ON public.hr_employment_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_hr_append_only_guard();
DROP TRIGGER IF EXISTS hr_employment_versions_no_truncate ON public.hr_employment_versions;
CREATE TRIGGER hr_employment_versions_no_truncate
  BEFORE TRUNCATE ON public.hr_employment_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_hr_append_only_guard();

CREATE TABLE IF NOT EXISTS public.hr_staff_assignments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  employment_id   uuid NOT NULL,
  kind            varchar(40) NOT NULL,
  target_id       uuid,
  effective_from  date NOT NULL,
  effective_to    date,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_staff_assignments_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT hr_staff_assignments_period_check CHECK (effective_to IS NULL OR effective_to > effective_from)
);
CREATE INDEX IF NOT EXISTS hr_staff_assignments_employment_idx
  ON public.hr_staff_assignments (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_exit_transitions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  employment_id     uuid NOT NULL,
  intent_id         uuid NOT NULL,
  effective_at      timestamptz NOT NULL,
  state             varchar(20) NOT NULL CHECK (state IN ('scheduled', 'cancelled', 'effected')),
  reason            varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  actor_id          uuid NOT NULL,
  cancelled_at      timestamptz,
  cancelled_by      uuid,
  cancel_intent_id  uuid,
  cancel_reason     varchar(500),
  fencing_event_ref uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_exit_transitions_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT hr_exit_transitions_cancel_check CHECK (
    (state = 'cancelled') = (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND cancel_intent_id IS NOT NULL)
  ),
  CONSTRAINT hr_exit_transitions_effected_check CHECK (state <> 'effected' OR fencing_event_ref IS NOT NULL),
  CONSTRAINT hr_exit_transitions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT hr_exit_transitions_cancel_intent_key UNIQUE (tenant_id, cancel_intent_id)
);
CREATE INDEX IF NOT EXISTS hr_exit_transitions_employment_idx
  ON public.hr_exit_transitions (tenant_id, organization_id, employment_id);
-- At most one scheduled exit per employment.
CREATE UNIQUE INDEX IF NOT EXISTS hr_exit_transitions_one_scheduled
  ON public.hr_exit_transitions (tenant_id, employment_id) WHERE state = 'scheduled';

CREATE TABLE IF NOT EXISTS public.hr_linkages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  scope_kind      varchar(10) NOT NULL CHECK (scope_kind IN ('LEAF', 'TENANT')),
  kind            varchar(40) NOT NULL CHECK (kind IN ('person_account', 'person_employment', 'employment_payee')),
  left_ref        uuid NOT NULL,
  right_ref       uuid NOT NULL,
  proof_ref       varchar(200) NOT NULL CHECK (btrim(proof_ref) <> ''),
  requested_by    uuid NOT NULL,
  verified_by     uuid NOT NULL,
  intent_id       uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_linkages_distinct_verifier CHECK (verified_by <> requested_by),
  CONSTRAINT hr_linkages_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT hr_linkages_pair_key UNIQUE (tenant_id, kind, left_ref, right_ref)
);

CREATE TABLE IF NOT EXISTS public.hr_partition_contact (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_contact_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_contact_employment_idx
  ON public.hr_partition_contact (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_partition_identity (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_identity_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_identity_employment_idx
  ON public.hr_partition_identity (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_partition_safeguarding (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_safeguarding_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_safeguarding_employment_idx
  ON public.hr_partition_safeguarding (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_partition_qualifications (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_qualifications_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_qualifications_employment_idx
  ON public.hr_partition_qualifications (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_partition_health (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_health_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_health_employment_idx
  ON public.hr_partition_health (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_partition_conduct (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_conduct_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_conduct_employment_idx
  ON public.hr_partition_conduct (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_partition_performance (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_performance_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_performance_employment_idx
  ON public.hr_partition_performance (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_partition_compensation (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_compensation_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_compensation_employment_idx
  ON public.hr_partition_compensation (tenant_id, organization_id, employment_id);

CREATE TABLE IF NOT EXISTS public.hr_partition_bank_tax (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  employment_id      uuid NOT NULL,
  classification     varchar(40) NOT NULL,
  payload_ciphertext text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_partition_bank_tax_employment_fk FOREIGN KEY (tenant_id, organization_id, employment_id)
    REFERENCES public.hr_employments (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS hr_partition_bank_tax_employment_idx
  ON public.hr_partition_bank_tax (tenant_id, organization_id, employment_id);

-- RLS on every table; direct client access denied (static statements, no loops).
ALTER TABLE public.hr_employments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_employments_deny_direct ON public.hr_employments;
CREATE POLICY hr_employments_deny_direct ON public.hr_employments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_employment_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_employment_versions_deny_direct ON public.hr_employment_versions;
CREATE POLICY hr_employment_versions_deny_direct ON public.hr_employment_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_staff_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_staff_assignments_deny_direct ON public.hr_staff_assignments;
CREATE POLICY hr_staff_assignments_deny_direct ON public.hr_staff_assignments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_exit_transitions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_exit_transitions_deny_direct ON public.hr_exit_transitions;
CREATE POLICY hr_exit_transitions_deny_direct ON public.hr_exit_transitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_linkages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_linkages_deny_direct ON public.hr_linkages;
CREATE POLICY hr_linkages_deny_direct ON public.hr_linkages
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_contact ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_contact_deny_direct ON public.hr_partition_contact;
CREATE POLICY hr_partition_contact_deny_direct ON public.hr_partition_contact
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_identity ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_identity_deny_direct ON public.hr_partition_identity;
CREATE POLICY hr_partition_identity_deny_direct ON public.hr_partition_identity
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_safeguarding ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_safeguarding_deny_direct ON public.hr_partition_safeguarding;
CREATE POLICY hr_partition_safeguarding_deny_direct ON public.hr_partition_safeguarding
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_qualifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_qualifications_deny_direct ON public.hr_partition_qualifications;
CREATE POLICY hr_partition_qualifications_deny_direct ON public.hr_partition_qualifications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_health ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_health_deny_direct ON public.hr_partition_health;
CREATE POLICY hr_partition_health_deny_direct ON public.hr_partition_health
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_conduct ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_conduct_deny_direct ON public.hr_partition_conduct;
CREATE POLICY hr_partition_conduct_deny_direct ON public.hr_partition_conduct
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_performance ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_performance_deny_direct ON public.hr_partition_performance;
CREATE POLICY hr_partition_performance_deny_direct ON public.hr_partition_performance
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_compensation ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_compensation_deny_direct ON public.hr_partition_compensation;
CREATE POLICY hr_partition_compensation_deny_direct ON public.hr_partition_compensation
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
ALTER TABLE public.hr_partition_bank_tax ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hr_partition_bank_tax_deny_direct ON public.hr_partition_bank_tax;
CREATE POLICY hr_partition_bank_tax_deny_direct ON public.hr_partition_bank_tax
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;

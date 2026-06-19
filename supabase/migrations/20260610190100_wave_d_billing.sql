-- Wave D — Billing subsystem.
--
-- Backs the platform/owner billing + subscription surfaces that currently 404:
--   * Plan upgrade requests  : POST /upgrade-requests, POST /owner/upgrade-requests/{id}/review
--   * Tenant usage history   : GET  /owner/usage/history
--   * Payment methods        : DELETE /organization/billing/payment-methods/{id},
--                              POST /organization/billing/payment-methods/{id}/set-default
--   * Custom-plan builder     : GET /feature-catalog, /parameter-catalog, /addon-catalog,
--                              /pricing-rules (global platform catalogs)
--   * Customer organizations : POST /organizations (owner billing org with currency/contacts)
--   * Core auto-enroll        : POST /students/:studentId/auto-enroll-core
--                              (subject_catalog + student_subject_enrollments)
--   * Bank-transfer billing   : GET /finance/bank-transfers,
--                              PATCH /finance/bank-transfers/:requestId/:action
--   * Payment audit log       : POST /finance/payment-events
--   * Currency reference data : GET /currency-rates
--
-- Tenant-scoped tables use the standard RLS pattern
-- ((tenant_id = get_user_tenant_id()) OR is_platform_admin(), FOR ALL).
-- Global catalog tables (plan_feature_catalog / plan_parameter_catalog /
-- plan_addon_catalog / plan_pricing_rules) carry NO tenant_id: platform admins
-- get full write access and any authenticated user gets read access.
-- tenant_id is always resolved from the JWT on the backend, never trusted from
-- the client. Fully idempotent / re-runnable.

-- ---------------------------------------------------------------------------
-- plan_upgrade_requests — tenant raises a plan-upgrade request; owner reviews.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_upgrade_requests (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid,
  requested_by          uuid,
  current_plan_id       uuid,
  requested_template_id uuid,
  reason                text,
  status                text NOT NULL DEFAULT 'pending',
  reviewed_by           uuid,
  reviewed_at           timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_upgrade_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_upgrade_requests_tenant_iso' AND polrelid='public.plan_upgrade_requests'::regclass) THEN
    CREATE POLICY plan_upgrade_requests_tenant_iso ON public.plan_upgrade_requests
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_tenant       ON public.plan_upgrade_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_organization ON public.plan_upgrade_requests(organization_id);
CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_requested_by ON public.plan_upgrade_requests(requested_by);
CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_status       ON public.plan_upgrade_requests(status);
CREATE INDEX IF NOT EXISTS idx_plan_upgrade_requests_created_at   ON public.plan_upgrade_requests(created_at DESC);

-- ---------------------------------------------------------------------------
-- tenant_usage_snapshots — per-tenant historical usage time-series.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tenant_usage_snapshots (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  snapshot_date   date NOT NULL,
  active_students integer NOT NULL DEFAULT 0,
  active_staff    integer NOT NULL DEFAULT 0,
  storage_used_mb integer NOT NULL DEFAULT 0,
  api_calls       integer NOT NULL DEFAULT 0,
  sms_sent        integer NOT NULL DEFAULT 0,
  email_sent      integer NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenant_usage_snapshots ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tenant_usage_snapshots_tenant_iso' AND polrelid='public.tenant_usage_snapshots'::regclass) THEN
    CREATE POLICY tenant_usage_snapshots_tenant_iso ON public.tenant_usage_snapshots
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tenant_usage_snapshots_tenant        ON public.tenant_usage_snapshots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_usage_snapshots_snapshot_date ON public.tenant_usage_snapshots(snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_tenant_usage_snapshots_created_at    ON public.tenant_usage_snapshots(created_at DESC);

-- ---------------------------------------------------------------------------
-- tenant_payment_methods — stored subscription payment methods (soft-delete).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tenant_payment_methods (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  type         text NOT NULL,
  is_default   boolean NOT NULL DEFAULT false,
  last_four    text,
  brand        text,
  expiry_month integer,
  expiry_year  integer,
  provider_ref text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz
);

ALTER TABLE public.tenant_payment_methods ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tenant_payment_methods_tenant_iso' AND polrelid='public.tenant_payment_methods'::regclass) THEN
    CREATE POLICY tenant_payment_methods_tenant_iso ON public.tenant_payment_methods
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tenant_payment_methods_tenant     ON public.tenant_payment_methods(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_payment_methods_is_default ON public.tenant_payment_methods(is_default);
CREATE INDEX IF NOT EXISTS idx_tenant_payment_methods_created_at ON public.tenant_payment_methods(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tenant_payment_methods_deleted_at ON public.tenant_payment_methods(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- plan_feature_catalog — GLOBAL custom-plan-builder feature options. No tenant.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_feature_catalog (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  category    text,
  base_price  numeric(15,2),
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_feature_catalog ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_feature_catalog_admin' AND polrelid='public.plan_feature_catalog'::regclass) THEN
    CREATE POLICY plan_feature_catalog_admin ON public.plan_feature_catalog
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_feature_catalog_read_auth' AND polrelid='public.plan_feature_catalog'::regclass) THEN
    CREATE POLICY plan_feature_catalog_read_auth ON public.plan_feature_catalog
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_feature_catalog_category   ON public.plan_feature_catalog(category);
CREATE INDEX IF NOT EXISTS idx_plan_feature_catalog_is_active  ON public.plan_feature_catalog(is_active);
CREATE INDEX IF NOT EXISTS idx_plan_feature_catalog_created_at ON public.plan_feature_catalog(created_at DESC);

-- ---------------------------------------------------------------------------
-- plan_parameter_catalog — GLOBAL plan-builder numeric params (tiered pricing).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_parameter_catalog (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key           text NOT NULL UNIQUE,
  name          text NOT NULL,
  unit          text,
  pricing_tiers jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_parameter_catalog ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_parameter_catalog_admin' AND polrelid='public.plan_parameter_catalog'::regclass) THEN
    CREATE POLICY plan_parameter_catalog_admin ON public.plan_parameter_catalog
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_parameter_catalog_read_auth' AND polrelid='public.plan_parameter_catalog'::regclass) THEN
    CREATE POLICY plan_parameter_catalog_read_auth ON public.plan_parameter_catalog
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_parameter_catalog_is_active  ON public.plan_parameter_catalog(is_active);
CREATE INDEX IF NOT EXISTS idx_plan_parameter_catalog_created_at ON public.plan_parameter_catalog(created_at DESC);

-- ---------------------------------------------------------------------------
-- plan_addon_catalog — GLOBAL plan-builder addon options (flat price).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_addon_catalog (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE,
  name        text NOT NULL,
  description text,
  price       numeric(15,2) NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_addon_catalog ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_addon_catalog_admin' AND polrelid='public.plan_addon_catalog'::regclass) THEN
    CREATE POLICY plan_addon_catalog_admin ON public.plan_addon_catalog
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_addon_catalog_read_auth' AND polrelid='public.plan_addon_catalog'::regclass) THEN
    CREATE POLICY plan_addon_catalog_read_auth ON public.plan_addon_catalog
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_addon_catalog_is_active  ON public.plan_addon_catalog(is_active);
CREATE INDEX IF NOT EXISTS idx_plan_addon_catalog_created_at ON public.plan_addon_catalog(created_at DESC);

-- ---------------------------------------------------------------------------
-- plan_pricing_rules — GLOBAL plan-builder pricing modifiers.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.plan_pricing_rules (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_type  text NOT NULL,
  config     jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_pricing_rules ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_pricing_rules_admin' AND polrelid='public.plan_pricing_rules'::regclass) THEN
    CREATE POLICY plan_pricing_rules_admin ON public.plan_pricing_rules
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='plan_pricing_rules_read_auth' AND polrelid='public.plan_pricing_rules'::regclass) THEN
    CREATE POLICY plan_pricing_rules_read_auth ON public.plan_pricing_rules
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_plan_pricing_rules_rule_type  ON public.plan_pricing_rules(rule_type);
CREATE INDEX IF NOT EXISTS idx_plan_pricing_rules_is_active  ON public.plan_pricing_rules(is_active);
CREATE INDEX IF NOT EXISTS idx_plan_pricing_rules_created_at ON public.plan_pricing_rules(created_at DESC);

-- ---------------------------------------------------------------------------
-- owner_customer_organizations — owner-created customer org with billing fields.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.owner_customer_organizations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name                  text NOT NULL,
  billing_contact_email text,
  billing_contact_phone text,
  currency              text NOT NULL DEFAULT 'KES',
  is_active             boolean NOT NULL DEFAULT true,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.owner_customer_organizations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='owner_customer_organizations_tenant_iso' AND polrelid='public.owner_customer_organizations'::regclass) THEN
    CREATE POLICY owner_customer_organizations_tenant_iso ON public.owner_customer_organizations
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_owner_customer_organizations_tenant     ON public.owner_customer_organizations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_owner_customer_organizations_is_active  ON public.owner_customer_organizations(is_active);
CREATE INDEX IF NOT EXISTS idx_owner_customer_organizations_created_at ON public.owner_customer_organizations(created_at DESC);

-- ---------------------------------------------------------------------------
-- subject_catalog — tenant subject definitions with core/optional grouping.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.subject_catalog (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  subject_code      text NOT NULL,
  name              text NOT NULL,
  is_core           boolean NOT NULL DEFAULT false,
  optional_group_id uuid,
  applicable_levels text[],
  weighting         numeric,
  credits           integer,
  department_id     uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subject_catalog ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='subject_catalog_tenant_iso' AND polrelid='public.subject_catalog'::regclass) THEN
    CREATE POLICY subject_catalog_tenant_iso ON public.subject_catalog
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_subject_catalog_tenant            ON public.subject_catalog(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_subject_code      ON public.subject_catalog(subject_code);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_is_core           ON public.subject_catalog(is_core);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_optional_group_id ON public.subject_catalog(optional_group_id);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_department_id     ON public.subject_catalog(department_id);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_created_at        ON public.subject_catalog(created_at DESC);

-- ---------------------------------------------------------------------------
-- student_subject_enrollments — per-student subject enrollment (soft-delete).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.student_subject_enrollments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id   uuid NOT NULL,
  subject_code text NOT NULL,
  enrolled_at  timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  locked       boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz
);

ALTER TABLE public.student_subject_enrollments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='student_subject_enrollments_tenant_iso' AND polrelid='public.student_subject_enrollments'::regclass) THEN
    CREATE POLICY student_subject_enrollments_tenant_iso ON public.student_subject_enrollments
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_tenant       ON public.student_subject_enrollments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_student_id   ON public.student_subject_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_subject_code ON public.student_subject_enrollments(subject_code);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_created_at   ON public.student_subject_enrollments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_deleted_at   ON public.student_subject_enrollments(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- bank_transfer_requests — tenant subscription bank-transfer requests (soft-delete).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.payment_events (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payment_type   text NOT NULL,
  payment_method text NOT NULL,
  amount         numeric(15,2) NOT NULL,
  currency       text NOT NULL,
  status         text NOT NULL,
  transaction_id text,
  description    text,
  created_by     uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='payment_events_tenant_iso' AND polrelid='public.payment_events'::regclass) THEN
    CREATE POLICY payment_events_tenant_iso ON public.payment_events
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_payment_events_tenant         ON public.payment_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_status         ON public.payment_events(status);
CREATE INDEX IF NOT EXISTS idx_payment_events_transaction_id ON public.payment_events(transaction_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_created_by     ON public.payment_events(created_by);
CREATE INDEX IF NOT EXISTS idx_payment_events_created_at     ON public.payment_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_events_deleted_at     ON public.payment_events(deleted_at) WHERE deleted_at IS NOT NULL;

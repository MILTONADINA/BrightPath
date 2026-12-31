-- Feature 52 FR-022 to FR-024: platform operator custom report definitions.
-- Each definition is about one school (tenant_id NOT NULL). Append-only:
-- the backend may read and add, never rewrite.
-- Restore path: forward recovery. Definitions are history and are retained; before
-- any exists, an additive migration may drop the two new tables with no fact lost.
CREATE TABLE public.platform_custom_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name varchar(200) NOT NULL,
  description varchar(2000) NOT NULL DEFAULT '',
  data_source varchar(40) NOT NULL
    CHECK (data_source IN ('tenants', 'subscription_invoices', 'plan_instances')),
  created_by uuid NOT NULL,
  intent_id uuid NOT NULL CONSTRAINT platform_custom_reports_intent_key UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT platform_custom_reports_id_tenant_key UNIQUE (id, tenant_id)
);
CREATE INDEX idx_platform_custom_reports_tenant
  ON public.platform_custom_reports (tenant_id);

CREATE TABLE public.platform_custom_report_columns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  report_id uuid NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  column_name varchar(60) NOT NULL,
  CONSTRAINT platform_custom_report_columns_position_key UNIQUE (report_id, position),
  CONSTRAINT platform_custom_report_columns_name_key UNIQUE (report_id, column_name),
  CONSTRAINT platform_custom_report_columns_report_fkey
    FOREIGN KEY (report_id, tenant_id)
    REFERENCES public.platform_custom_reports (id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX idx_platform_custom_report_columns_tenant
  ON public.platform_custom_report_columns (tenant_id);

ALTER TABLE public.platform_custom_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_custom_report_columns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_custom_reports, public.platform_custom_report_columns
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.platform_custom_reports,
  public.platform_custom_report_columns TO service_role;
CREATE POLICY platform_custom_reports_backend_only ON public.platform_custom_reports
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_custom_report_columns_backend_only ON public.platform_custom_report_columns
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

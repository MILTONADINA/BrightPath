-- Sensitive platform configuration and financial KPIs must not be readable
-- with the browser-shipped anon key. The original USING (true) policies were
-- applicable to PUBLIC, and a later blanket table grant completed the exposure.

BEGIN;

REVOKE SELECT ON TABLE
  public.analytics_monthly_metrics,
  public.platform_payment_settings,
  public.platform_settings
FROM anon, PUBLIC;

-- Future tables must opt into anonymous access explicitly. Retaining the old
-- blanket default would recreate this exposure on the next platform table
-- whose RLS policy was accidentally broad.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE SELECT ON TABLES FROM anon;

GRANT SELECT ON TABLE
  public.analytics_monthly_metrics,
  public.platform_payment_settings,
  public.platform_settings
TO authenticated, service_role;

DROP POLICY IF EXISTS analytics_monthly_metrics_read
  ON public.analytics_monthly_metrics;
CREATE POLICY analytics_monthly_metrics_read
  ON public.analytics_monthly_metrics
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS platform_payment_settings_read
  ON public.platform_payment_settings;
CREATE POLICY platform_payment_settings_read
  ON public.platform_payment_settings
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS platform_settings_read
  ON public.platform_settings;
CREATE POLICY platform_settings_read
  ON public.platform_settings
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (public.is_platform_admin());

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'analytics_monthly_metrics',
    'platform_payment_settings',
    'platform_settings'
  ]
  LOOP
    IF has_table_privilege(
      'anon',
      format('public.%I', table_name),
      'SELECT'
    ) THEN
      RAISE EXCEPTION 'anon still has SELECT on public.%', table_name;
    END IF;

    IF EXISTS (
      SELECT 1
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = table_name
        AND cmd IN ('SELECT', 'ALL')
        AND roles && ARRAY['public', 'anon']::name[]
    ) THEN
      RAISE EXCEPTION
        'public/anon SELECT policy still applies to public.%', table_name;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = table_name
        AND policyname = table_name || '_read'
        AND cmd = 'SELECT'
        AND roles = ARRAY['authenticated']::name[]
        AND qual IN ('is_platform_admin()', 'public.is_platform_admin()')
    ) THEN
      RAISE EXCEPTION
        'platform-admin read policy is missing or overbroad on public.%',
        table_name;
    END IF;
  END LOOP;
END
$$;

COMMIT;

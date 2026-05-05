-- Migration: split `_write` FOR ALL policies into per-command policies.
--
-- Background
-- ----------
-- 17 platform-config tables carry a public `_read` (USING true / org-iso)
-- policy AND a `_write` policy attached as `FOR ALL` with a stricter
-- USING clause (e.g. `is_platform_admin()`). Because FOR ALL covers
-- SELECT as well as INSERT/UPDATE/DELETE, the planner counts both
-- policies as candidates for a SELECT, raising
-- `multiple_permissive_policies` for every role × command pair.
--
-- The runtime semantics are unchanged when we split the FOR ALL policy
-- into three explicit `FOR INSERT`, `FOR UPDATE`, `FOR DELETE` policies:
--   - SELECT: `_read` covers everyone (USING true / org-iso). The
--     write predicate is a strict subset (only platform_admin), so
--     OR-combining adds nothing — dropping the SELECT branch from
--     `_write` does not remove access.
--   - INSERT/UPDATE/DELETE: only the write predicate applies, identical
--     to before.
--
-- Confirmed before applying:
--   * Every `_write` row had `polcmd = '*'`.
--   * `policy_templates_admin_write` had matching USING and WITH CHECK
--     (`is_platform_admin()`), so its INSERT branch needs the same
--     expression. The other 16 had `WITH CHECK = NULL`, which means
--     PG synthesizes WITH CHECK from USING for INSERT.
--
-- Net advisor delta: ~96 multiple_permissive warnings removed.

BEGIN;

-- ----------------------------------------------------------------
-- Helper: rebuild a "_write FOR ALL" policy as 3 per-command policies.
-- We call it for each table by passing the original write policy name,
-- the USING expression, the CHECK expression (defaults to USING when
-- null in source), and the prefix to use for the three new policies.
-- ----------------------------------------------------------------

CREATE OR REPLACE FUNCTION pg_temp.split_for_all_write(
  table_name text,
  old_policy_name text,
  new_prefix text,
  predicate text
) RETURNS void
LANGUAGE plpgsql
AS $fn$
BEGIN
  -- Drop the old FOR ALL write policy.
  EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', old_policy_name, table_name);

  -- INSERT — needs WITH CHECK
  EXECUTE format(
    'CREATE POLICY %I ON public.%I AS PERMISSIVE FOR INSERT WITH CHECK (%s)',
    new_prefix || '_insert', table_name, predicate
  );

  -- UPDATE — needs both USING and WITH CHECK
  EXECUTE format(
    'CREATE POLICY %I ON public.%I AS PERMISSIVE FOR UPDATE USING (%s) WITH CHECK (%s)',
    new_prefix || '_update', table_name, predicate, predicate
  );

  -- DELETE — needs USING only
  EXECUTE format(
    'CREATE POLICY %I ON public.%I AS PERMISSIVE FOR DELETE USING (%s)',
    new_prefix || '_delete', table_name, predicate
  );
END
$fn$;

-- ----------------------------------------------------------------
-- 16 tables with predicate = `is_platform_admin()`
-- ----------------------------------------------------------------

SELECT pg_temp.split_for_all_write('analytics_monthly_metrics', 'analytics_monthly_metrics_write', 'analytics_monthly_metrics_write', 'is_platform_admin()');
SELECT pg_temp.split_for_all_write('currency_rates',           'currency_rates_write',           'currency_rates_write',           'is_platform_admin()');
SELECT pg_temp.split_for_all_write('department_presets',       'department_presets_write',       'department_presets_write',       'is_platform_admin()');
SELECT pg_temp.split_for_all_write('permissions',              'permissions_write',              'permissions_write',              'is_platform_admin()');
SELECT pg_temp.split_for_all_write('plan_definitions',         'plan_definitions_write',         'plan_definitions_write',         'is_platform_admin()');
SELECT pg_temp.split_for_all_write('plan_entitlements',        'plan_entitlements_write',        'plan_entitlements_write',        'is_platform_admin()');
SELECT pg_temp.split_for_all_write('platform_payment_settings','platform_payment_settings_write','platform_payment_settings_write','is_platform_admin()');
SELECT pg_temp.split_for_all_write('platform_settings',        'platform_settings_write',        'platform_settings_write',        'is_platform_admin()');
SELECT pg_temp.split_for_all_write('pricing_tiers',            'pricing_tiers_write',            'pricing_tiers_write',            'is_platform_admin()');
SELECT pg_temp.split_for_all_write('role_permissions',         'role_permissions_write',         'role_permissions_write',         'is_platform_admin()');
SELECT pg_temp.split_for_all_write('subscription_addons',      'subscription_addons_write',      'subscription_addons_write',      'is_platform_admin()');
SELECT pg_temp.split_for_all_write('subscription_plans',       'subscription_plans_write',       'subscription_plans_write',       'is_platform_admin()');
SELECT pg_temp.split_for_all_write('supported_locales',        'supported_locales_write',        'supported_locales_write',        'is_platform_admin()');
SELECT pg_temp.split_for_all_write('system_health_metrics',    'system_health_metrics_write',    'system_health_metrics_write',    'is_platform_admin()');
SELECT pg_temp.split_for_all_write('system_notifications',     'system_notifications_write',     'system_notifications_write',     'is_platform_admin()');
SELECT pg_temp.split_for_all_write('policy_templates',         'policy_templates_admin_write',   'policy_templates_admin_write',   'is_platform_admin()');

-- ----------------------------------------------------------------
-- 1 table with predicate = `(is_org_admin() OR is_platform_admin())`.
-- Note its `_read` policy carries the SAME predicate, so OR'd against
-- the new write policies is identical. Drop `_read` to eliminate the
-- redundancy entirely.
-- ----------------------------------------------------------------

SELECT pg_temp.split_for_all_write(
  'organization_billing_contacts',
  'org_billing_contacts_write',
  'org_billing_contacts_write',
  '(is_org_admin() OR is_platform_admin())'
);
DROP POLICY IF EXISTS org_billing_contacts_read ON public.organization_billing_contacts;

-- After the drop, recreate a SELECT-only equivalent so the predicate
-- remains documented at the SELECT layer (no FOR ALL on this table now).
CREATE POLICY org_billing_contacts_read
  ON public.organization_billing_contacts
  AS PERMISSIVE
  FOR SELECT
  USING (is_org_admin() OR is_platform_admin());

-- ----------------------------------------------------------------
-- Sanity-check: every affected table must still have at least
-- INSERT/UPDATE/DELETE permitting policies after the rewrite.
-- ----------------------------------------------------------------

DO $$
DECLARE
  tbl text;
  cmds char[];
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'analytics_monthly_metrics','currency_rates','department_presets',
    'permissions','plan_definitions','plan_entitlements',
    'platform_payment_settings','platform_settings','policy_templates',
    'pricing_tiers','role_permissions','subscription_addons',
    'subscription_plans','supported_locales','system_health_metrics',
    'system_notifications','organization_billing_contacts'
  ]
  LOOP
    SELECT array_agg(DISTINCT polcmd) INTO cmds
      FROM pg_policy
     WHERE polrelid = ('public.' || tbl)::regclass;

    IF NOT ('a' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost INSERT-permitting policy', tbl;
    END IF;
    IF NOT ('w' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost UPDATE-permitting policy', tbl;
    END IF;
    IF NOT ('d' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost DELETE-permitting policy', tbl;
    END IF;
    IF NOT ('r' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost SELECT-permitting policy', tbl;
    END IF;
  END LOOP;
END
$$;

COMMIT;

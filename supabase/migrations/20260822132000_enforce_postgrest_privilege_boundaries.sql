-- R122 / INV-AUTHZ-003: replace inherited blanket PostgREST access with an
-- explicit boundary. Business data remains server-owned; only two read-only
-- Postgres Changes surfaces retain narrowly scoped SELECT.

BEGIN;

-- Read-only preflight: every object receiving an explicit browser grant must
-- exist and already have RLS. A divergent target aborts before any ACL changes,
-- so the effective cutover below is all-or-nothing in this transaction.
DO $preflight$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'profiles',
    'analytics_monthly_metrics',
    'permissions',
    'platform_payment_settings',
    'platform_settings',
    'role_permissions',
    'system_notifications',
    'audit_logs',
    'plan_instances',
    'payment_installments',
    'conversation_participants',
    'conversation_messages',
    'notifications',
    'user_consents',
    'currency_rates',
    'department_presets',
    'plan_definitions',
    'plan_entitlements',
    'plan_features',
    'plan_templates',
    'pricing_tiers',
    'subscription_addons',
    'subscription_plans',
    'supported_locales'
  ]
  LOOP
    IF to_regclass(format('public.%I', table_name)) IS NULL THEN
      RAISE EXCEPTION 'PostgREST boundary preflight: missing public.%', table_name;
    END IF;
  END LOOP;

  FOREACH table_name IN ARRAY ARRAY[
    'conversation_messages',
    'notifications',
    'currency_rates',
    'department_presets',
    'plan_definitions',
    'plan_entitlements',
    'plan_features',
    'plan_templates',
    'pricing_tiers',
    'subscription_addons',
    'subscription_plans',
    'supported_locales'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_class relation
      JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
      WHERE namespace.nspname = 'public'
        AND relation.relname = table_name
        AND relation.relkind IN ('r', 'p')
        AND relation.relrowsecurity
    ) THEN
      RAISE EXCEPTION
        'PostgREST boundary preflight: RLS is not enabled on public.%',
        table_name;
    END IF;
  END LOOP;
END
$preflight$;

-- Policy-only helpers live outside Supabase's exposed schemas, so granting
-- authenticated EXECUTE permits RLS evaluation without creating a callable
-- /rest/v1/rpc endpoint.
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA app_private TO authenticated;

-- Realtime authorization needs participation without exposing the membership
-- table itself. This helper is outside the exposed public schema and binds the
-- decision to auth.uid(); the browser cannot choose a user id.
CREATE OR REPLACE FUNCTION app_private.is_active_conversation_participant(
  target_conversation_id uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_participants participant
    WHERE participant.conversation_id = target_conversation_id
      AND participant.user_id = (SELECT auth.uid())
      AND participant.left_at IS NULL
  )
$$;

REVOKE ALL ON FUNCTION app_private.is_active_conversation_participant(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.is_active_conversation_participant(uuid)
  TO authenticated;

-- Close every historical table/sequence/routine grant before restoring the
-- audited allowlists below. This deliberately starts from the effective schema
-- state left by 20260420140000 (including its blanket anon SELECT); no fixture
-- or operator must pre-revoke the defect for this migration to pass.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public
  FROM anon, authenticated, PUBLIC;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public
  FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA public
  FROM anon, authenticated, PUBLIC;

-- Remove ACLs held through group-role membership as well. Direct catalog scans
-- of grantee = authenticated miss this path; the effective assertions below
-- independently verify the result with has_*_privilege.
DO $inherited_privileges$
DECLARE
  inherited_role text;
BEGIN
  FOR inherited_role IN
    WITH RECURSIVE browser_roles(oid) AS (
      SELECT 'anon'::regrole::oid
      UNION
      SELECT 'authenticated'::regrole::oid
      UNION
      SELECT membership.roleid
      FROM pg_auth_members membership
      JOIN browser_roles browser ON browser.oid = membership.member
    )
    SELECT role.rolname
    FROM browser_roles browser
    JOIN pg_roles role ON role.oid = browser.oid
    WHERE role.rolname NOT IN ('anon', 'authenticated')
    ORDER BY role.rolname
  LOOP
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM %I',
      inherited_role
    );
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM %I',
      inherited_role
    );
    EXECUTE format(
      'REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA public FROM %I',
      inherited_role
    );
  END LOOP;
END
$inherited_privileges$;

-- Default ACLs belong to the object-creating role, not necessarily the role
-- executing this migration. Revoke browser defaults for every actual public
-- object owner and every role with a public-schema default ACL. A caller that
-- cannot administer one of those owners fails here and rolls the transaction
-- back instead of leaving a partial privilege cutover.
DO $default_privileges$
DECLARE
  owner_name text;
  inherited_role text;
BEGIN
  FOR owner_name IN
    SELECT DISTINCT owner_role.rolname
    FROM pg_roles owner_role
    JOIN (
      SELECT relation.relowner AS owner_oid
      FROM pg_class relation
      JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
      WHERE namespace.nspname = 'public'
      UNION
      SELECT routine.proowner
      FROM pg_proc routine
      JOIN pg_namespace namespace ON namespace.oid = routine.pronamespace
      WHERE namespace.nspname = 'public'
      UNION
      SELECT defaults.defaclrole
      FROM pg_default_acl defaults
      LEFT JOIN pg_namespace namespace ON namespace.oid = defaults.defaclnamespace
      WHERE namespace.nspname = 'public'
         OR defaults.defaclnamespace = 0
    ) owner_ids ON owner_ids.owner_oid = owner_role.oid
    ORDER BY owner_role.rolname
  LOOP
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated, PUBLIC',
      owner_name
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated, PUBLIC',
      owner_name
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated, PUBLIC',
      owner_name
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated, PUBLIC',
      owner_name
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE EXECUTE ON ROUTINES FROM anon, authenticated, PUBLIC',
      owner_name
    );
    -- Function EXECUTE has a built-in PUBLIC default. A schema-qualified
    -- default revoke is not sufficient on every supported PostgreSQL engine;
    -- remove the owning role's global browser default as well. Future public
    -- RPCs must opt in by audited signature.
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE EXECUTE ON ROUTINES FROM anon, authenticated, PUBLIC',
      owner_name
    );
    FOR inherited_role IN
      WITH RECURSIVE browser_roles(oid) AS (
        SELECT 'anon'::regrole::oid
        UNION
        SELECT 'authenticated'::regrole::oid
        UNION
        SELECT membership.roleid
        FROM pg_auth_members membership
        JOIN browser_roles browser ON browser.oid = membership.member
      )
      SELECT role.rolname
      FROM browser_roles browser
      JOIN pg_roles role ON role.oid = browser.oid
      WHERE role.rolname NOT IN ('anon', 'authenticated')
      ORDER BY role.rolname
    LOOP
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL PRIVILEGES ON TABLES FROM %I',
        owner_name,
        inherited_role
      );
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL PRIVILEGES ON TABLES FROM %I',
        owner_name,
        inherited_role
      );
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL PRIVILEGES ON SEQUENCES FROM %I',
        owner_name,
        inherited_role
      );
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL PRIVILEGES ON SEQUENCES FROM %I',
        owner_name,
        inherited_role
      );
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE EXECUTE ON ROUTINES FROM %I',
        owner_name,
        inherited_role
      );
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE EXECUTE ON ROUTINES FROM %I',
        owner_name,
        inherited_role
      );
    END LOOP;
  END LOOP;
END
$default_privileges$;

-- Platform configuration, authorization topology, and the obsolete global
-- notification table are never browser-readable. The NestJS backend uses the
-- service_role and is the canonical reader for these tables.
REVOKE SELECT ON TABLE
  public.analytics_monthly_metrics,
  public.permissions,
  public.platform_payment_settings,
  public.platform_settings,
  public.role_permissions,
  public.system_notifications
FROM anon, authenticated, PUBLIC;

GRANT SELECT ON TABLE
  public.analytics_monthly_metrics,
  public.permissions,
  public.platform_payment_settings,
  public.platform_settings,
  public.role_permissions,
  public.system_notifications
TO service_role;

DROP POLICY IF EXISTS analytics_monthly_metrics_read
  ON public.analytics_monthly_metrics;
DROP POLICY IF EXISTS permissions_read
  ON public.permissions;
DROP POLICY IF EXISTS platform_payment_settings_read
  ON public.platform_payment_settings;
DROP POLICY IF EXISTS platform_settings_read
  ON public.platform_settings;
DROP POLICY IF EXISTS role_permissions_read
  ON public.role_permissions;
DROP POLICY IF EXISTS system_notifications_read
  ON public.system_notifications;

-- Audit records are append-only backend evidence. An authenticated browser must
-- not be able to forge an action for itself or for another tenant/user.
REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLE public.audit_logs
  FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT ON TABLE public.audit_logs TO service_role;
DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;

-- Anonymous access is limited to non-user-specific reference catalogues used
-- before authentication. Each relation was required to have RLS in preflight;
-- no anonymous mutation or sequence privilege is restored.
GRANT SELECT ON TABLE
  public.currency_rates,
  public.department_presets,
  public.plan_definitions,
  public.plan_entitlements,
  public.plan_features,
  public.plan_templates,
  public.pricing_tiers,
  public.subscription_addons,
  public.subscription_plans,
  public.supported_locales
TO anon;

-- The catalogues above are deliberately public reference data. Replace any
-- inherited policy implementation with a plain read-only anon predicate so a
-- revoked public helper cannot turn a legitimate catalogue read into 42501.
DO $anonymous_catalog_policies$
DECLARE
  table_name text;
  policy_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'currency_rates',
    'department_presets',
    'plan_definitions',
    'plan_entitlements',
    'plan_features',
    'plan_templates',
    'pricing_tiers',
    'subscription_addons',
    'subscription_plans',
    'supported_locales'
  ]
  LOOP
    FOR policy_name IN
      SELECT policy.policyname
      FROM pg_policies policy
      WHERE policy.schemaname = 'public'
        AND policy.tablename = table_name
        AND policy.cmd IN ('SELECT', 'ALL')
        AND policy.roles && ARRAY['public', 'anon']::name[]
    LOOP
      EXECUTE format(
        'DROP POLICY %I ON public.%I', policy_name, table_name
      );
    END LOOP;
    EXECUTE format(
      'CREATE POLICY postgrest_public_catalog_select ON public.%I FOR SELECT TO anon USING (true)',
      table_name
    );
  END LOOP;
END
$anonymous_catalog_policies$;

-- Remove every policy that could participate in one of the authenticated
-- allowlist commands, including unexpectedly named permissive policies. Exact
-- replacements below are then the only browser-applicable gates.
DO $authenticated_allowlist_policies$
DECLARE
  policy_record record;
BEGIN
  FOR policy_record IN
    SELECT policy.tablename, policy.policyname
    FROM pg_policies policy
    WHERE policy.schemaname = 'public'
      AND policy.roles && ARRAY['public', 'authenticated']::name[]
      AND (
        (
          policy.tablename = 'user_consents'
          AND policy.cmd IN ('SELECT', 'INSERT', 'ALL')
        )
        OR (
          policy.tablename IN ('conversation_messages', 'notifications')
          AND policy.cmd IN ('SELECT', 'ALL')
        )
      )
  LOOP
    EXECUTE format(
      'DROP POLICY %I ON public.%I',
      policy_record.policyname,
      policy_record.tablename
    );
  END LOOP;
END
$authenticated_allowlist_policies$;

-- Approved direct-client exceptions for Postgres Changes. New messages still
-- travel through NestJS; the client receives only rows for conversations in
-- which the verified actor is currently active. Notifications are recipient
-- only. No INSERT/UPDATE/DELETE or participant-table grant is restored.
DROP POLICY IF EXISTS conversation_messages_tenant_select
  ON public.conversation_messages;
DROP POLICY IF EXISTS conv_messages_select ON public.conversation_messages;
CREATE POLICY conv_messages_select ON public.conversation_messages
  FOR SELECT TO authenticated
  USING (
    app_private.is_active_conversation_participant(conversation_id)
  );

DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (recipient_id = (SELECT auth.uid()));

GRANT SELECT ON TABLE
  public.conversation_messages,
  public.notifications
TO authenticated;

-- Effective postconditions. has_*_privilege includes grants inherited through
-- PUBLIC and role membership, unlike direct ACL-row scans. The matrix covers
-- every public relation, sequence, and function rather than a sample of named
-- attack tables.
DO $assertions$
DECLARE
  relation_record record;
  routine_record record;
  sequence_record record;
  role_name text;
  privilege_name text;
  expected_privilege boolean;
  effective_privilege boolean;
  unsafe_default text;
  table_name text;
BEGIN
  FOR relation_record IN
    SELECT
      namespace.nspname AS schema_name,
      relation.relname AS relation_name,
      relation.oid AS relation_oid
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'public'
      AND relation.relkind IN ('r', 'p', 'v', 'm', 'f')
    ORDER BY relation.relname
  LOOP
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      FOREACH privilege_name IN ARRAY ARRAY[
        'SELECT',
        'INSERT',
        'UPDATE',
        'DELETE',
        'TRUNCATE',
        'REFERENCES',
        'TRIGGER'
      ]
      LOOP
        expected_privilege :=
          (
            role_name = 'anon'
            AND privilege_name = 'SELECT'
            AND relation_record.relation_name = ANY (ARRAY[
              'currency_rates',
              'department_presets',
              'plan_definitions',
              'plan_entitlements',
              'plan_features',
              'plan_templates',
              'pricing_tiers',
              'subscription_addons',
              'subscription_plans',
              'supported_locales'
            ])
          )
          OR (
            role_name = 'authenticated'
            AND (
              relation_record.relation_name IN (
                'conversation_messages', 'notifications'
              )
              AND privilege_name = 'SELECT'
            )
          );

        effective_privilege := has_table_privilege(
          role_name,
          relation_record.relation_oid,
          privilege_name
        );
        IF effective_privilege IS DISTINCT FROM expected_privilege THEN
          RAISE EXCEPTION
            'unexpected effective privilege %.% % for % (expected %, got %)',
            relation_record.schema_name,
            relation_record.relation_name,
            privilege_name,
            role_name,
            expected_privilege,
            effective_privilege;
        END IF;

        IF NOT expected_privilege
           AND privilege_name IN ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES')
           AND has_any_column_privilege(
             role_name,
             relation_record.relation_oid,
             privilege_name
           ) THEN
          RAISE EXCEPTION
            'unexpected effective column privilege %.% % for %',
            relation_record.schema_name,
            relation_record.relation_name,
            privilege_name,
            role_name;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;

  FOR sequence_record IN
    SELECT relation.oid, relation.relname
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'public'
      AND relation.relkind = 'S'
  LOOP
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      FOREACH privilege_name IN ARRAY ARRAY['USAGE', 'SELECT', 'UPDATE']
      LOOP
        IF has_sequence_privilege(
          role_name, sequence_record.oid, privilege_name
        ) THEN
          RAISE EXCEPTION
            'browser role % retains % on public sequence %',
            role_name,
            privilege_name,
            sequence_record.relname;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;

  -- The audited public-RPC allowlist is intentionally empty: current clients
  -- use Supabase only for Auth, Functions, and Realtime above.
  FOR routine_record IN
    SELECT routine.oid, routine.oid::regprocedure AS signature
    FROM pg_proc routine
    JOIN pg_namespace namespace ON namespace.oid = routine.pronamespace
    WHERE namespace.nspname = 'public'
  LOOP
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      IF has_function_privilege(
        role_name, routine_record.oid, 'EXECUTE'
      ) THEN
        RAISE EXCEPTION
          'browser role % retains public routine EXECUTE on %',
          role_name,
          routine_record.signature;
      END IF;
    END LOOP;
  END LOOP;

  WITH RECURSIVE browser_grantees(oid) AS (
    SELECT 0::oid
    UNION
    SELECT 'anon'::regrole::oid
    UNION
    SELECT 'authenticated'::regrole::oid
    UNION
    SELECT membership.roleid
    FROM pg_auth_members membership
    JOIN browser_grantees inherited ON inherited.oid = membership.member
  )
  SELECT string_agg(
    format(
      '%s:%s:%s',
      owner_role.rolname,
      defaults.defaclobjtype,
      acl.privilege_type
    ),
    ', ' ORDER BY owner_role.rolname, defaults.defaclobjtype, acl.privilege_type
  )
  INTO unsafe_default
  FROM pg_default_acl defaults
  LEFT JOIN pg_namespace namespace ON namespace.oid = defaults.defaclnamespace
  JOIN pg_roles owner_role ON owner_role.oid = defaults.defaclrole
  CROSS JOIN LATERAL aclexplode(defaults.defaclacl) acl
  JOIN browser_grantees browser ON browser.oid = acl.grantee
  WHERE (
      namespace.nspname = 'public'
      OR defaults.defaclnamespace = 0
    )
    AND defaults.defaclobjtype IN ('r', 'S', 'f');

  IF unsafe_default IS NOT NULL THEN
    RAISE EXCEPTION
      'browser-effective public default privileges remain: %', unsafe_default;
  END IF;

  FOREACH table_name IN ARRAY ARRAY[
    'currency_rates',
    'department_presets',
    'plan_definitions',
    'plan_entitlements',
    'plan_features',
    'plan_templates',
    'pricing_tiers',
    'subscription_addons',
    'subscription_plans',
    'supported_locales'
  ]
  LOOP
    IF (
      SELECT count(*)
      FROM pg_policies policy
      WHERE policy.schemaname = 'public'
        AND policy.tablename = table_name
        AND policy.cmd IN ('SELECT', 'ALL')
        AND policy.roles && ARRAY['public', 'anon']::name[]
    ) <> 1 OR NOT EXISTS (
      SELECT 1
      FROM pg_policies policy
      WHERE policy.schemaname = 'public'
        AND policy.tablename = table_name
        AND policy.policyname = 'postgrest_public_catalog_select'
        AND policy.cmd = 'SELECT'
        AND policy.roles = ARRAY['anon']::name[]
        AND policy.qual = 'true'
    ) THEN
      RAISE EXCEPTION
        'anonymous reference grant lacks an applicable RLS policy on public.%',
        table_name;
    END IF;
  END LOOP;

  -- Every authenticated browser grant has an exact policy which uses only
  -- auth.uid() or an app_private helper. Consent history now travels through
  -- NestJS, so no browser-applicable consent policy or ACL may survive.
  IF (
    SELECT count(*)
    FROM pg_policies policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'user_consents'
      AND policy.cmd IN ('SELECT', 'INSERT', 'ALL')
      AND policy.roles && ARRAY['public', 'authenticated']::name[]
  ) <> 0 OR (
    SELECT count(*)
    FROM pg_policies policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'conversation_messages'
      AND policy.cmd IN ('SELECT', 'ALL')
      AND policy.roles && ARRAY['public', 'authenticated']::name[]
  ) <> 1 OR (
    SELECT count(*)
    FROM pg_policies policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'notifications'
      AND policy.cmd IN ('SELECT', 'ALL')
      AND policy.roles && ARRAY['public', 'authenticated']::name[]
  ) <> 1 OR NOT EXISTS (
    SELECT 1 FROM pg_policies policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'conversation_messages'
      AND policy.policyname = 'conv_messages_select'
      AND policy.cmd = 'SELECT'
      AND policy.roles = ARRAY['authenticated']::name[]
      AND policy.qual LIKE '%app_private.is_active_conversation_participant%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_policies policy
    WHERE policy.schemaname = 'public'
      AND policy.tablename = 'notifications'
      AND policy.policyname = 'notifications_select'
      AND policy.cmd = 'SELECT'
      AND policy.roles = ARRAY['authenticated']::name[]
      AND policy.qual LIKE '%auth.uid()%'
  ) THEN
    RAISE EXCEPTION
      'authenticated allowlist lacks its exact private/self RLS policy';
  END IF;

  IF NOT has_schema_privilege('authenticated', 'app_private', 'USAGE')
     OR has_schema_privilege('anon', 'app_private', 'USAGE')
     OR NOT has_function_privilege(
       'authenticated',
       'app_private.is_active_conversation_participant(uuid)',
       'EXECUTE'
     )
     OR has_function_privilege(
       'anon',
       'app_private.is_active_conversation_participant(uuid)',
       'EXECUTE'
     ) THEN
    RAISE EXCEPTION
      'private RLS-helper schema privileges are not least-privilege';
  END IF;

  FOREACH privilege_name IN ARRAY ARRAY[
    'SELECT', 'INSERT', 'UPDATE', 'DELETE'
  ]
  LOOP
    IF NOT has_table_privilege(
      'service_role', 'public.plan_instances', privilege_name
    ) THEN
      RAISE EXCEPTION
        'service_role backend privilege % was not preserved on plan_instances',
        privilege_name;
    END IF;
  END LOOP;
END
$assertions$;

COMMIT;

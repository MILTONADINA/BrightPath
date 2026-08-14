-- Close the blanket PostgREST authorization bypass introduced by
-- 20260420140000_grant_postgrest_access.sql.
--
-- The clients use Supabase directly only for Auth, narrowly owner-scoped
-- self-service records, and two Postgres Changes subscriptions. Business data
-- otherwise goes through NestJS. A legacy report Edge Function binds the
-- caller JWT to its PostgREST client, so its read-only table footprint remains
-- available behind a restrictive management-role gate.

BEGIN;

-- Policy helpers live outside PostgREST's exposed `public` schema. PostgreSQL
-- checks EXECUTE while evaluating RLS, so authenticated must be able to call
-- these helpers; placing them in `private` keeps that permission from creating
-- /rest/v1/rpc endpoints.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_platform_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT public.is_platform_admin();
$$;
REVOKE ALL ON FUNCTION private.is_platform_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_platform_admin()
  TO authenticated, service_role;

-- Deny public-schema data access by default. Supabase Auth uses the separate
-- auth schema, and the backend's service_role privileges are intentionally not
-- changed here.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM authenticated;

-- Undo the future-object privilege escalation as well. New public tables and
-- sequences must opt into client access in the migration that creates them.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL PRIVILEGES ON SEQUENCES FROM authenticated;

-- Realtime authorization for conversation_messages must be able to determine
-- membership without granting authenticated users direct SELECT on the
-- conversation_participants table.
CREATE OR REPLACE FUNCTION private.is_active_conversation_participant(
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
    FROM public.conversation_participants cp
    WHERE cp.conversation_id = target_conversation_id
      AND cp.user_id = (SELECT auth.uid())
      AND cp.left_at IS NULL
  );
$$;
REVOKE ALL ON FUNCTION private.is_active_conversation_participant(uuid)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_active_conversation_participant(uuid)
  TO authenticated, service_role;

DROP POLICY IF EXISTS conv_messages_select
  ON public.conversation_messages;
CREATE POLICY conv_messages_select
  ON public.conversation_messages
  FOR SELECT
  TO authenticated
  USING (
    private.is_active_conversation_participant(conversation_id)
  );

-- The legacy generate-pdf-report Edge Function uses a service key but replaces
-- its Authorization header with the caller JWT, so PostgREST evaluates it as
-- authenticated. Preserve its read-only footprint, but require the same
-- management tier enforced inside the function. Parent/student/support roles
-- fail closed even if they call /rest/v1 directly.
CREATE OR REPLACE FUNCTION private.can_read_edge_reports(target_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT
    target_tenant_id IS NOT NULL
    AND target_tenant_id = public.get_user_tenant_id()
    AND EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = (SELECT auth.uid())
        AND ur.tenant_id = target_tenant_id
        AND lower(ur.role::text) = ANY (ARRAY[
          'vendor', 'platform_admin', 'super_admin',
          'owner', 'school_owner', 'org_admin',
          'vice_chancellor', 'deputy_vice_chancellor', 'registrar',
          'university_bursar', 'principal', 'headmaster', 'headmistress',
          'head_teacher', 'deputy_principal', 'deputy_academics',
          'director_of_studies', 'senior_master', 'tvet_principal',
          'tvet_deputy', 'tvet_registrar', 'dean', 'associate_dean',
          'department_chair', 'program_coordinator', 'hod',
          'head_of_department', 'hod_tvet', 'games_master',
          'discipline_master', 'industrial_liaison',
          'attachment_coordinator', 'admin', 'school_admin', 'bursar',
          'finance', 'finance_officer', 'accountant', 'exam_officer',
          'professor'
        ]::text[])
    );
$$;
REVOKE ALL ON FUNCTION private.can_read_edge_reports(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.can_read_edge_reports(uuid)
  TO authenticated, service_role;

DO $migration$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'payments',
    'invoices',
    'students',
    'attendance_entries',
    'attendance_records',
    'grades',
    'subjects'
  ]
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS authenticated_edge_report_read_gate ON public.%I',
      table_name
    );
    EXECUTE format(
      $policy$
        CREATE POLICY authenticated_edge_report_read_gate
          ON public.%1$I
          AS RESTRICTIVE
          FOR SELECT
          TO authenticated
          USING (
            private.can_read_edge_reports(tenant_id)
            OR private.is_platform_admin()
          )
      $policy$,
      table_name
    );
  END LOOP;
END
$migration$;

-- The GDPR export/delete functions only need the caller's own profile, roles,
-- and sessions. Restrictive policies turn the older tenant-wide predicates into
-- owner-only reads for the authenticated PostgREST role.
DROP POLICY IF EXISTS authenticated_profile_self_read_gate
  ON public.profiles;
CREATE POLICY authenticated_profile_self_read_gate
  ON public.profiles
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR private.is_platform_admin()
  );

-- The delete-data function updates only the caller's profile. Keep that true
-- even if an older permissive profile policy is broadened later.
DROP POLICY IF EXISTS authenticated_profile_self_update_gate
  ON public.profiles;
CREATE POLICY authenticated_profile_self_update_gate
  ON public.profiles
  AS RESTRICTIVE
  FOR UPDATE
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR private.is_platform_admin()
  )
  WITH CHECK (
    id = (SELECT auth.uid())
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS authenticated_user_roles_self_read_gate
  ON public.user_roles;
CREATE POLICY authenticated_user_roles_self_read_gate
  ON public.user_roles
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS authenticated_user_sessions_self_read_gate
  ON public.user_sessions;
CREATE POLICY authenticated_user_sessions_self_read_gate
  ON public.user_sessions
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR private.is_platform_admin()
  );

-- Recreate the sole notification read policy with an executable, non-exposed
-- platform helper. Realtime authorization evaluates this policy for every
-- delivered row.
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (
    recipient_id = (SELECT auth.uid())
    OR private.is_platform_admin()
  );

-- A caller may only create a pending erasure request for themselves. Status
-- transitions remain backend-only.
DROP POLICY IF EXISTS authenticated_gdpr_request_insert_gate
  ON public.gdpr_requests;
CREATE POLICY authenticated_gdpr_request_insert_gate
  ON public.gdpr_requests
  AS RESTRICTIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND request_type = 'delete'
    AND status = 'pending'
  );

-- Explicit client exceptions. No table not named here is reachable through
-- PostgREST with an authenticated JWT.
GRANT SELECT, INSERT ON public.user_consents TO authenticated;

GRANT SELECT ON public.profiles TO authenticated;
-- The GDPR deletion function only changes these two columns. A column grant
-- prevents a caller from changing their tenant_id or other identity fields.
GRANT UPDATE (status, archived_at) ON public.profiles TO authenticated;
GRANT INSERT ON public.gdpr_requests TO authenticated;
GRANT SELECT ON public.user_roles, public.user_sessions TO authenticated;

-- Realtime subscriptions are read-only. notification reads are already
-- recipient-scoped; conversation message reads use the participant helper above.
GRANT SELECT ON
  public.notifications,
  public.conversation_messages
TO authenticated;

-- Authenticated WebAuthn registration uses owner-scoped RLS. Pre-login
-- authentication uses service_role and is unaffected by these grants.
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.webauthn_challenges
  TO authenticated;
GRANT SELECT, INSERT, DELETE
  ON public.webauthn_credentials
  TO authenticated;

-- Read-only footprint of generate-pdf-report. Every table is additionally
-- constrained by authenticated_edge_report_read_gate above.
GRANT SELECT ON
  public.payments,
  public.invoices,
  public.students,
  public.attendance_entries,
  public.attendance_records,
  public.grades,
  public.subjects
TO authenticated;

-- ---------------------------------------------------------------------------
-- Executable assertions: abort the migration if a blanket/default grant or a
-- missing RLS gate would leave the bypass reachable.
-- ---------------------------------------------------------------------------
DO $assertions$
DECLARE
  unexpected_table_privileges text;
  unexpected_column_privileges text;
  unexpected_sequence_privileges text;
  unexpected_default_privileges text;
  table_name text;
BEGIN
  WITH allowed(table_name, privilege_type) AS (
    VALUES
      ('user_consents', 'SELECT'),
      ('user_consents', 'INSERT'),
      ('profiles', 'SELECT'),
      ('gdpr_requests', 'INSERT'),
      ('user_roles', 'SELECT'),
      ('user_sessions', 'SELECT'),
      ('notifications', 'SELECT'),
      ('conversation_messages', 'SELECT'),
      ('webauthn_challenges', 'SELECT'),
      ('webauthn_challenges', 'INSERT'),
      ('webauthn_challenges', 'UPDATE'),
      ('webauthn_challenges', 'DELETE'),
      ('webauthn_credentials', 'SELECT'),
      ('webauthn_credentials', 'INSERT'),
      ('webauthn_credentials', 'DELETE'),
      ('payments', 'SELECT'),
      ('invoices', 'SELECT'),
      ('students', 'SELECT'),
      ('attendance_entries', 'SELECT'),
      ('attendance_records', 'SELECT'),
      ('grades', 'SELECT'),
      ('subjects', 'SELECT')
  )
  SELECT string_agg(
    format('%I:%s', c.relname, acl.privilege_type),
    ', ' ORDER BY c.relname, acl.privilege_type
  )
  INTO unexpected_table_privileges
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  CROSS JOIN LATERAL aclexplode(c.relacl) acl
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
    AND acl.grantee = 'authenticated'::regrole::oid
    AND NOT EXISTS (
      SELECT 1
      FROM allowed a
      WHERE a.table_name = c.relname
        AND a.privilege_type = acl.privilege_type
    );

  IF unexpected_table_privileges IS NOT NULL THEN
    RAISE EXCEPTION
      'authenticated has unexpected public table privileges: %',
      unexpected_table_privileges;
  END IF;

  WITH allowed(table_name, column_name, privilege_type) AS (
    VALUES
      ('profiles', 'status', 'UPDATE'),
      ('profiles', 'archived_at', 'UPDATE')
  )
  SELECT string_agg(
    format('%I.%I:%s', c.relname, a.attname, acl.privilege_type),
    ', ' ORDER BY c.relname, a.attname, acl.privilege_type
  )
  INTO unexpected_column_privileges
  FROM pg_attribute a
  JOIN pg_class c ON c.oid = a.attrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  CROSS JOIN LATERAL aclexplode(a.attacl) acl
  WHERE n.nspname = 'public'
    AND acl.grantee = 'authenticated'::regrole::oid
    AND NOT EXISTS (
      SELECT 1
      FROM allowed expected
      WHERE expected.table_name = c.relname
        AND expected.column_name = a.attname
        AND expected.privilege_type = acl.privilege_type
    );

  IF unexpected_column_privileges IS NOT NULL THEN
    RAISE EXCEPTION
      'authenticated has unexpected public column privileges: %',
      unexpected_column_privileges;
  END IF;

  SELECT string_agg(
    format('%I:%s', c.relname, acl.privilege_type),
    ', ' ORDER BY c.relname, acl.privilege_type
  )
  INTO unexpected_sequence_privileges
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  CROSS JOIN LATERAL aclexplode(c.relacl) acl
  WHERE n.nspname = 'public'
    AND c.relkind = 'S'
    AND acl.grantee = 'authenticated'::regrole::oid;

  IF unexpected_sequence_privileges IS NOT NULL THEN
    RAISE EXCEPTION
      'authenticated still has public sequence privileges: %',
      unexpected_sequence_privileges;
  END IF;

  SELECT string_agg(
    format('%s:%s', d.defaclobjtype, acl.privilege_type),
    ', ' ORDER BY d.defaclobjtype, acl.privilege_type
  )
  INTO unexpected_default_privileges
  FROM pg_default_acl d
  JOIN pg_namespace n ON n.oid = d.defaclnamespace
  CROSS JOIN LATERAL aclexplode(d.defaclacl) acl
  WHERE n.nspname = 'public'
    AND d.defaclobjtype IN ('r', 'S')
    AND acl.grantee = 'authenticated'::regrole::oid;

  IF unexpected_default_privileges IS NOT NULL THEN
    RAISE EXCEPTION
      'authenticated still has public default privileges: %',
      unexpected_default_privileges;
  END IF;

  -- Concrete attack surfaces from the finding must have no write grant.
  FOREACH table_name IN ARRAY ARRAY[
    'payment_installments',
    'grades',
    'quiz_attempts',
    'api_keys'
  ]
  LOOP
    IF has_table_privilege(
      'authenticated',
      format('public.%I', table_name),
      'INSERT'
    ) OR has_table_privilege(
      'authenticated',
      format('public.%I', table_name),
      'UPDATE'
    ) OR has_table_privilege(
      'authenticated',
      format('public.%I', table_name),
      'DELETE'
    ) THEN
      RAISE EXCEPTION
        'authenticated still has business-table write access on public.%',
        table_name;
    END IF;
  END LOOP;

  -- Low-privilege direct reads of the legacy report tables must meet a
  -- restrictive role predicate, even though SELECT is retained for the Edge
  -- Function's caller-bound PostgREST client.
  FOREACH table_name IN ARRAY ARRAY[
    'payments',
    'invoices',
    'students',
    'attendance_entries',
    'attendance_records',
    'grades',
    'subjects'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = table_name
        AND policyname = 'authenticated_edge_report_read_gate'
        AND permissive = 'RESTRICTIVE'
        AND cmd = 'SELECT'
        AND roles = ARRAY['authenticated']::name[]
        AND qual LIKE '%private.can_read_edge_reports%'
    ) THEN
      RAISE EXCEPTION
        'management-only report read gate is missing on public.%',
        table_name;
    END IF;
  END LOOP;

  IF NOT has_schema_privilege('authenticated', 'private', 'USAGE')
    OR NOT has_function_privilege(
      'authenticated',
      'private.is_platform_admin()',
      'EXECUTE'
    )
    OR NOT has_function_privilege(
      'authenticated',
      'private.is_active_conversation_participant(uuid)',
      'EXECUTE'
    )
    OR NOT has_function_privilege(
      'authenticated',
      'private.can_read_edge_reports(uuid)',
      'EXECUTE'
    )
  THEN
    RAISE EXCEPTION
      'authenticated cannot execute a required non-exposed RLS helper';
  END IF;

  IF has_table_privilege(
    'authenticated',
    'public.payment_installments',
    'SELECT'
  ) OR has_table_privilege(
    'authenticated',
    'public.api_keys',
    'SELECT'
  ) OR has_table_privilege(
    'authenticated',
    'public.quiz_attempts',
    'SELECT'
  ) THEN
    RAISE EXCEPTION
      'authenticated still has a non-exception business-table read grant';
  END IF;

  IF NOT (
    has_table_privilege(
      'service_role',
      'public.payment_installments',
      'SELECT'
    )
    AND has_table_privilege(
      'service_role',
      'public.payment_installments',
      'INSERT'
    )
    AND has_table_privilege(
      'service_role',
      'public.payment_installments',
      'UPDATE'
    )
    AND has_table_privilege(
      'service_role',
      'public.payment_installments',
      'DELETE'
    )
  ) THEN
    RAISE EXCEPTION
      'service_role backend access was not preserved';
  END IF;
END
$assertions$;

COMMIT;

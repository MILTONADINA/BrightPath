-- Make organization authority derive from the organization being acted on.
-- The previous zero-argument helper accepted an admin role held anywhere, so
-- org-A authority plus an ordinary org-B membership authorized writes to B.

BEGIN;

-- RLS callers need EXECUTE on policy helpers. Keep that permission in a schema
-- which PostgREST does not expose as RPC endpoints.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_org_admin(target_org uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT
    target_org IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.organizations o
      JOIN public.org_users ou
        ON ou.organization_id = o.id
       AND ou.user_id = (SELECT auth.uid())
       AND ou.status = 'active'
      JOIN public.user_roles ur
        ON ur.user_id = ou.user_id
       AND ur.organization_id = o.id
       AND ur.tenant_id = o.tenant_id
      WHERE o.id = target_org
        AND lower(ur.role::text) = ANY (ARRAY[
          'admin',
          'owner',
          'principal',
          'org_admin',
          'school_admin'
        ]::text[])
    );
$$;
REVOKE ALL ON FUNCTION public.is_org_admin(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_org_admin(uuid)
  FROM anon, authenticated;

COMMENT ON FUNCTION public.is_org_admin(uuid) IS
  'True only when auth.uid() is an active member holding an admin role in the target organization and matching tenant.';

CREATE OR REPLACE FUNCTION private.is_org_admin(target_org uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT public.is_org_admin(target_org);
$$;
REVOKE ALL ON FUNCTION private.is_org_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_org_admin(uuid)
  TO authenticated, service_role;

-- Some legacy policies protect tenant-wide rows which have no single
-- organization_id (for example academic years and terms). Their closest safe
-- equivalent is an admin role held in an active organization of that target
-- tenant; an admin role from another tenant must not confer authority.
CREATE OR REPLACE FUNCTION private.is_tenant_org_admin(target_tenant uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT
    target_tenant IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.organizations o
      JOIN public.org_users ou
        ON ou.organization_id = o.id
       AND ou.user_id = (SELECT auth.uid())
       AND ou.status = 'active'
      JOIN public.user_roles ur
        ON ur.user_id = ou.user_id
       AND ur.organization_id = o.id
       AND ur.tenant_id = o.tenant_id
      WHERE o.tenant_id = target_tenant
        AND lower(ur.role::text) = ANY (ARRAY[
          'admin',
          'owner',
          'principal',
          'org_admin',
          'school_admin'
        ]::text[])
    );
$$;
REVOKE ALL ON FUNCTION private.is_tenant_org_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_tenant_org_admin(uuid)
  TO authenticated, service_role;

-- Keep the old signature for object compatibility, but make it fail closed.
-- Every live RLS policy is migrated to the scoped overload below.
CREATE OR REPLACE FUNCTION public.is_org_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT false;
$$;
REVOKE ALL ON FUNCTION public.is_org_admin() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_org_admin()
  FROM anon, authenticated;

COMMENT ON FUNCTION public.is_org_admin() IS
  'Deprecated fail-closed compatibility overload; RLS policies must call is_org_admin(target_org uuid).';

-- Older core policies that still referenced the global helper.
DROP POLICY IF EXISTS organizations_insert ON public.organizations;
CREATE POLICY organizations_insert
  ON public.organizations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS organizations_update ON public.organizations;
CREATE POLICY organizations_update
  ON public.organizations
  FOR UPDATE
  TO authenticated
  USING (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(id)
    )
    OR private.is_platform_admin()
  )
  WITH CHECK (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS students_insert ON public.students;
CREATE POLICY students_insert
  ON public.students
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS students_delete ON public.students;
CREATE POLICY students_delete
  ON public.students
  FOR DELETE
  TO authenticated
  USING (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS staff_insert ON public.staff;
CREATE POLICY staff_insert
  ON public.staff
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS staff_update ON public.staff;
CREATE POLICY staff_update
  ON public.staff
  FOR UPDATE
  TO authenticated
  USING (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  )
  WITH CHECK (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS staff_delete ON public.staff;
CREATE POLICY staff_delete
  ON public.staff
  FOR DELETE
  TO authenticated
  USING (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS user_roles_insert ON public.user_roles;
CREATE POLICY user_roles_insert
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS user_roles_update ON public.user_roles;
CREATE POLICY user_roles_update
  ON public.user_roles
  FOR UPDATE
  TO authenticated
  USING (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  )
  WITH CHECK (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS user_roles_delete ON public.user_roles;
CREATE POLICY user_roles_delete
  ON public.user_roles
  FOR DELETE
  TO authenticated
  USING (
    (
      tenant_id = public.get_user_tenant_id()
      AND private.is_org_admin(organization_id)
    )
    OR private.is_platform_admin()
  );

-- Organization membership rows: authority and active membership must both be
-- held in the row's organization, not assembled from two different orgs.
DROP POLICY IF EXISTS org_users_select ON public.org_users;
CREATE POLICY org_users_select
  ON public.org_users
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_insert ON public.org_users;
CREATE POLICY org_users_admin_insert
  ON public.org_users
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_update ON public.org_users;
CREATE POLICY org_users_admin_update
  ON public.org_users
  FOR UPDATE
  TO authenticated
  USING (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  )
  WITH CHECK (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_delete ON public.org_users;
CREATE POLICY org_users_admin_delete
  ON public.org_users
  FOR DELETE
  TO authenticated
  USING (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

-- Billing-contact writes carry the same target organization discriminator.
DROP POLICY IF EXISTS org_billing_contacts_write_insert
  ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_insert
  ON public.organization_billing_contacts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS org_billing_contacts_write_update
  ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_update
  ON public.organization_billing_contacts
  FOR UPDATE
  TO authenticated
  USING (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  )
  WITH CHECK (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS org_billing_contacts_write_delete
  ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_delete
  ON public.organization_billing_contacts
  FOR DELETE
  TO authenticated
  USING (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

-- policy_templates previously combined membership in the target org with an
-- unrelated admin role row. The scoped helper performs both checks together
-- and also rejects inactive memberships.
DROP POLICY IF EXISTS policy_templates_insert ON public.policy_templates;
CREATE POLICY policy_templates_insert
  ON public.policy_templates
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS policy_templates_update ON public.policy_templates;
CREATE POLICY policy_templates_update
  ON public.policy_templates
  FOR UPDATE
  TO authenticated
  USING (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  )
  WITH CHECK (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

DROP POLICY IF EXISTS policy_templates_delete ON public.policy_templates;
CREATE POLICY policy_templates_delete
  ON public.policy_templates
  FOR DELETE
  TO authenticated
  USING (
    private.is_org_admin(organization_id)
    OR private.is_platform_admin()
  );

-- The 2026-01 policy splitter copied the old zero-argument predicate into
-- per-command policies on several academic/finance tables. Rewrite every such
-- live historical policy in place while preserving its name, command, roles,
-- permissiveness, and non-admin conditions. Organization-bearing rows use the
-- exact target organization; tenant-wide rows use the target-tenant helper.
DO $rewrite_legacy_policies$
DECLARE
  policy_record record;
  replacement_predicate text;
  rewritten_using text;
  rewritten_check text;
  policy_roles text;
BEGIN
  FOR policy_record IN
    SELECT *
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        COALESCE(qual, '') || ' ' || COALESCE(with_check, '')
      ) ~ '(^|[^[:alnum:]_])(([[:alpha:]_][[:alnum:]_]*[.])?is_org_admin)[[:space:]]*[(][[:space:]]*[)]'
    ORDER BY tablename, policyname
  LOOP
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = policy_record.schemaname
        AND table_name = policy_record.tablename
        AND column_name = 'organization_id'
    ) THEN
      replacement_predicate := 'private.is_org_admin(organization_id)';
    ELSIF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = policy_record.schemaname
        AND table_name = policy_record.tablename
        AND column_name = 'tenant_id'
    ) THEN
      replacement_predicate := 'private.is_tenant_org_admin(tenant_id)';
    ELSE
      RAISE EXCEPTION
        'cannot scope %.%: no organization_id or tenant_id target column',
        policy_record.tablename,
        policy_record.policyname;
    END IF;

    rewritten_using := regexp_replace(
      policy_record.qual,
      '(([[:alpha:]_][[:alnum:]_]*[.])?is_org_admin)[[:space:]]*[(][[:space:]]*[)]',
      replacement_predicate,
      'gi'
    );
    rewritten_check := regexp_replace(
      policy_record.with_check,
      '(([[:alpha:]_][[:alnum:]_]*[.])?is_org_admin)[[:space:]]*[(][[:space:]]*[)]',
      replacement_predicate,
      'gi'
    );

    SELECT string_agg(quote_ident(role_name::text), ', ')
    INTO policy_roles
    FROM unnest(policy_record.roles) AS role_name;

    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      policy_record.policyname,
      policy_record.schemaname,
      policy_record.tablename
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s%s%s',
      policy_record.policyname,
      policy_record.schemaname,
      policy_record.tablename,
      policy_record.permissive,
      policy_record.cmd,
      policy_roles,
      CASE
        WHEN rewritten_using IS NULL THEN ''
        ELSE format(' USING (%s)', rewritten_using)
      END,
      CASE
        WHEN rewritten_check IS NULL THEN ''
        ELSE format(' WITH CHECK (%s)', rewritten_check)
      END
    );
  END LOOP;
END
$rewrite_legacy_policies$;

-- ---------------------------------------------------------------------------
-- Executable assertions: abort if the helper loses any target correlation or
-- any live policy still calls the zero-argument predicate.
-- ---------------------------------------------------------------------------
DO $assertions$
DECLARE
  scoped_definition text;
  unscoped_policies text;
  missing_scoped_policies text;
BEGIN
  SELECT pg_get_functiondef('public.is_org_admin(uuid)'::regprocedure)
  INTO scoped_definition;

  IF scoped_definition NOT LIKE '%o.id = target_org%'
    OR scoped_definition NOT LIKE '%ou.organization_id = o.id%'
    OR scoped_definition NOT LIKE '%ou.status = ''active''%'
    OR scoped_definition NOT LIKE '%ur.organization_id = o.id%'
    OR scoped_definition NOT LIKE '%ur.tenant_id = o.tenant_id%'
  THEN
    RAISE EXCEPTION
      'is_org_admin(uuid) is missing organization, membership, or tenant correlation';
  END IF;

  SELECT string_agg(
    format('%I.%I', tablename, policyname),
    ', ' ORDER BY tablename, policyname
  )
  INTO unscoped_policies
  FROM pg_policies
  WHERE schemaname = 'public'
    AND (
      COALESCE(qual, '') || ' ' || COALESCE(with_check, '')
    ) ~ '(^|[^[:alnum:]_])(([[:alpha:]_][[:alnum:]_]*[.])?is_org_admin)[[:space:]]*[(][[:space:]]*[)]';

  IF unscoped_policies IS NOT NULL THEN
    RAISE EXCEPTION
      'live RLS policies still call unscoped is_org_admin(): %',
      unscoped_policies;
  END IF;

  WITH expected(table_name, policy_name) AS (
    VALUES
      ('organizations', 'organizations_insert'),
      ('organizations', 'organizations_update'),
      ('students', 'students_insert'),
      ('students', 'students_delete'),
      ('staff', 'staff_insert'),
      ('staff', 'staff_update'),
      ('staff', 'staff_delete'),
      ('user_roles', 'user_roles_insert'),
      ('user_roles', 'user_roles_update'),
      ('user_roles', 'user_roles_delete'),
      ('org_users', 'org_users_select'),
      ('org_users', 'org_users_admin_insert'),
      ('org_users', 'org_users_admin_update'),
      ('org_users', 'org_users_admin_delete'),
      ('organization_billing_contacts', 'org_billing_contacts_write_insert'),
      ('organization_billing_contacts', 'org_billing_contacts_write_update'),
      ('organization_billing_contacts', 'org_billing_contacts_write_delete'),
      ('policy_templates', 'policy_templates_insert'),
      ('policy_templates', 'policy_templates_update'),
      ('policy_templates', 'policy_templates_delete')
  )
  SELECT string_agg(
    format('%I.%I', expected.table_name, expected.policy_name),
    ', ' ORDER BY expected.table_name, expected.policy_name
  )
  INTO missing_scoped_policies
  FROM expected
  WHERE NOT EXISTS (
    SELECT 1
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename = expected.table_name
      AND p.policyname = expected.policy_name
      AND (
        COALESCE(p.qual, '') || ' ' || COALESCE(p.with_check, '')
      ) LIKE '%private.is_org_admin(%'
  );

  IF missing_scoped_policies IS NOT NULL THEN
    RAISE EXCEPTION
      'expected organization-scoped policies are missing: %',
      missing_scoped_policies;
  END IF;

  IF has_function_privilege(
    'authenticated',
    'public.is_org_admin(uuid)',
    'EXECUTE'
  ) OR NOT has_function_privilege(
    'authenticated',
    'private.is_org_admin(uuid)',
    'EXECUTE'
  ) OR NOT has_function_privilege(
    'authenticated',
    'private.is_tenant_org_admin(uuid)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION
      'organization policy helper exposure/execution privileges are unsafe';
  END IF;

  IF public.is_org_admin() IS DISTINCT FROM false THEN
    RAISE EXCEPTION
      'zero-argument is_org_admin() compatibility overload is not fail closed';
  END IF;
END
$assertions$;

COMMIT;

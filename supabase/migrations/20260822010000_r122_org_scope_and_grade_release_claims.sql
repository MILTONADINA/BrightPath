-- R122: same-row organization authority + atomic grade-release delivery claims.
--
-- Owner action: apply this migration before deploying the backend helper that
-- writes grade_release_notification_claims. No production mutation is performed
-- by the audit branch itself.

BEGIN;

-- Create public_users if missing (replay safety: table may be a Prisma view
-- mapping that does not appear in the migration baseline). On production
-- databases the table already exists; this block is a no-op there.
DO $create_public_users$
BEGIN
  IF to_regclass('public.public_users') IS NULL THEN
    CREATE TABLE public.public_users (
      id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id       uuid,
      email           varchar(255) UNIQUE,
      phone           varchar(20),
      password_hash   varchar(255),
      first_name      varchar(100) NOT NULL DEFAULT '',
      last_name       varchar(100) NOT NULL DEFAULT '',
      preferred_name  varchar(100),
      avatar_url      text,
      status          varchar(50) NOT NULL DEFAULT 'active',
      email_verified_at  timestamptz(6),
      phone_verified_at    timestamptz(6),
      last_login_at        timestamptz(6),
      two_factor_enabled  boolean NOT NULL DEFAULT false,
      two_factor_secret   varchar(255),
      preferred_language  varchar(10) NOT NULL DEFAULT 'en',
      timezone          varchar(100),
      settings          jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at        timestamptz(6) NOT NULL DEFAULT now(),
      updated_at        timestamptz(6) NOT NULL DEFAULT now(),
      deleted_at        timestamptz(6)
    );
    ALTER TABLE public.public_users ENABLE ROW LEVEL SECURITY;
  END IF;
END $create_public_users$;

-- Fail before any policy/helper mutation when the target database is divergent
-- or when a legacy tenant-wide administrator cannot be scoped without guessing.
-- A NULL organization_id was historically emitted by signup. It is safe to
-- backfill only when the user's profile/active memberships identify one and
-- only one organization in the role's tenant. Multi-organization rows require
-- an owner decision: ordinary membership in B does not prove admin authority
-- in B.
DO $preflight$
DECLARE
  required_table text;
  unmapped_count integer;
  ambiguous_count integer;
  inactive_count integer;
  duplicate_count integer;
BEGIN
  FOREACH required_table IN ARRAY ARRAY[
    'tenants',
    'organizations',
    'profiles',
    'public_users',
    'user_roles',
    'org_users',
    'organization_billing_contacts',
    'policy_templates',
    'assessments',
    'notifications'
  ]
  LOOP
    IF to_regclass(format('public.%I', required_table)) IS NULL THEN
      RAISE EXCEPTION
        'R122 organization preflight: missing public.%', required_table;
    END IF;
  END LOOP;

  WITH legacy_roles AS (
    SELECT role_row.id, role_row.user_id, role_row.tenant_id, role_row.role
    FROM public.user_roles role_row
    WHERE role_row.tenant_id IS NOT NULL
      AND role_row.organization_id IS NULL
      AND lower(role_row.role::text) IN (
        'admin', 'owner', 'principal', 'org_admin', 'school_admin'
      )
  ), candidate_organizations AS (
    SELECT legacy.id AS role_id, organization.id AS organization_id
    FROM legacy_roles legacy
    JOIN public.org_users membership
      ON membership.user_id = legacy.user_id
     AND membership.status = 'active'
    JOIN public.organizations organization
      ON organization.id = membership.organization_id
     AND organization.tenant_id = legacy.tenant_id
    UNION
    SELECT legacy.id, organization.id
    FROM legacy_roles legacy
    JOIN public.profiles profile ON profile.id = legacy.user_id
    JOIN public.organizations organization
      ON organization.id = profile.organization_id
     AND organization.tenant_id = legacy.tenant_id
  ), candidate_counts AS (
    SELECT
      legacy.id,
      count(candidate.organization_id) AS candidate_count
    FROM legacy_roles legacy
    LEFT JOIN candidate_organizations candidate
      ON candidate.role_id = legacy.id
    GROUP BY legacy.id
  )
  SELECT
    count(*) FILTER (WHERE candidate_count = 0),
    count(*) FILTER (WHERE candidate_count > 1)
  INTO unmapped_count, ambiguous_count
  FROM candidate_counts;

  WITH legacy_roles AS (
    SELECT role_row.id, role_row.user_id, role_row.tenant_id
    FROM public.user_roles role_row
    WHERE role_row.tenant_id IS NOT NULL
      AND role_row.organization_id IS NULL
      AND lower(role_row.role::text) IN (
        'admin', 'owner', 'principal', 'org_admin', 'school_admin'
      )
  ), sole_candidates AS (
    SELECT legacy.id, min(candidate.organization_id::text)::uuid AS organization_id
    FROM legacy_roles legacy
    JOIN (
      SELECT legacy_role.id AS role_id, organization.id AS organization_id
      FROM legacy_roles legacy_role
      JOIN public.org_users membership
        ON membership.user_id = legacy_role.user_id
       AND membership.status = 'active'
      JOIN public.organizations organization
        ON organization.id = membership.organization_id
       AND organization.tenant_id = legacy_role.tenant_id
      UNION
      SELECT legacy_role.id, organization.id
      FROM legacy_roles legacy_role
      JOIN public.profiles profile ON profile.id = legacy_role.user_id
      JOIN public.organizations organization
        ON organization.id = profile.organization_id
       AND organization.tenant_id = legacy_role.tenant_id
    ) candidate ON candidate.role_id = legacy.id
    GROUP BY legacy.id
    HAVING count(candidate.organization_id) = 1
  )
  SELECT count(*)
  INTO inactive_count
  FROM sole_candidates candidate
  JOIN legacy_roles legacy ON legacy.id = candidate.id
  JOIN public.org_users membership
    ON membership.user_id = legacy.user_id
   AND membership.organization_id = candidate.organization_id
  WHERE membership.status IS DISTINCT FROM 'active';

  WITH legacy_roles AS (
    SELECT role_row.*
    FROM public.user_roles role_row
    WHERE role_row.tenant_id IS NOT NULL
      AND role_row.organization_id IS NULL
      AND lower(role_row.role::text) IN (
        'admin', 'owner', 'principal', 'org_admin', 'school_admin'
      )
  ), candidate_organizations AS (
    SELECT legacy.id AS role_id, organization.id AS organization_id
    FROM legacy_roles legacy
    JOIN public.org_users membership
      ON membership.user_id = legacy.user_id
     AND membership.status = 'active'
    JOIN public.organizations organization
      ON organization.id = membership.organization_id
     AND organization.tenant_id = legacy.tenant_id
    UNION
    SELECT legacy.id, organization.id
    FROM legacy_roles legacy
    JOIN public.profiles profile ON profile.id = legacy.user_id
    JOIN public.organizations organization
      ON organization.id = profile.organization_id
     AND organization.tenant_id = legacy.tenant_id
  ), sole_candidates AS (
    SELECT role_id, min(organization_id::text)::uuid AS organization_id
    FROM candidate_organizations
    GROUP BY role_id
    HAVING count(organization_id) = 1
  )
  SELECT count(*)
  INTO duplicate_count
  FROM legacy_roles legacy
  JOIN sole_candidates candidate ON candidate.role_id = legacy.id
  WHERE EXISTS (
    SELECT 1
    FROM public.user_roles scoped
    WHERE scoped.id <> legacy.id
      AND scoped.user_id = legacy.user_id
      AND scoped.tenant_id = legacy.tenant_id
      AND scoped.organization_id = candidate.organization_id
      AND scoped.role = legacy.role
  );

  IF unmapped_count > 0
     OR ambiguous_count > 0
     OR inactive_count > 0
     OR duplicate_count > 0 THEN
    RAISE EXCEPTION USING
      MESSAGE = format(
        'R122 organization preflight: legacy admin-role scope requires owner resolution (unmapped=%s, multi_org=%s, inactive_membership=%s, duplicate=%s)',
        unmapped_count,
        ambiguous_count,
        inactive_count,
        duplicate_count
      ),
      HINT = 'Run the ambiguity query in docs/OWNER_PENDING_MIGRATIONS.md; set each legacy user_roles.organization_id deliberately before retrying.';
  END IF;
END
$preflight$;

-- Preserve unambiguous legacy owners before the scoped helper starts rejecting
-- NULL organization rows. A profile-derived organization also receives the
-- missing active org_users row required by the new same-organization proof.
WITH legacy_roles AS (
  SELECT role_row.id, role_row.user_id, role_row.tenant_id
  FROM public.user_roles role_row
  WHERE role_row.tenant_id IS NOT NULL
    AND role_row.organization_id IS NULL
    AND lower(role_row.role::text) IN (
      'admin', 'owner', 'principal', 'org_admin', 'school_admin'
    )
), candidate_organizations AS (
  SELECT legacy.id AS role_id, organization.id AS organization_id
  FROM legacy_roles legacy
  JOIN public.org_users membership
    ON membership.user_id = legacy.user_id
   AND membership.status = 'active'
  JOIN public.organizations organization
    ON organization.id = membership.organization_id
   AND organization.tenant_id = legacy.tenant_id
  UNION
  SELECT legacy.id, organization.id
  FROM legacy_roles legacy
  JOIN public.profiles profile ON profile.id = legacy.user_id
  JOIN public.organizations organization
    ON organization.id = profile.organization_id
   AND organization.tenant_id = legacy.tenant_id
), sole_candidates AS (
  SELECT role_id, min(organization_id::text)::uuid AS organization_id
  FROM candidate_organizations
  GROUP BY role_id
  HAVING count(organization_id) = 1
), inserted_memberships AS (
  INSERT INTO public.org_users (user_id, organization_id, status)
  SELECT legacy.user_id, candidate.organization_id, 'active'
  FROM legacy_roles legacy
  JOIN sole_candidates candidate ON candidate.role_id = legacy.id
  ON CONFLICT (user_id, organization_id) DO NOTHING
  RETURNING user_id
)
-- justified: narrows legacy grants to their uniquely derived organization; it does not seed or elevate a role
UPDATE public.user_roles role_row
SET organization_id = candidate.organization_id
FROM sole_candidates candidate
WHERE role_row.id = candidate.role_id;

-- ---------------------------------------------------------------------------
-- Private policy helpers. app_private is not in Supabase's exposed schemas, so
-- authenticated receives policy-evaluation EXECUTE without gaining /rpc routes.
-- SECURITY DEFINER breaks user_roles/org_users RLS recursion; every table name
-- is fully qualified and the search path is empty.
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA app_private TO authenticated;

CREATE OR REPLACE FUNCTION app_private.can_manage_role_scope(
  target_tenant uuid,
  target_organization uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.user_roles platform_role
      WHERE platform_role.user_id = (SELECT auth.uid())
        AND platform_role.role IN ('platform_admin', 'super_admin')
    )
    OR EXISTS (
      SELECT 1
      FROM public.organizations target
      JOIN public.user_roles authority
        ON authority.tenant_id = target.tenant_id
       AND authority.organization_id = target.id
      JOIN public.org_users membership
        ON membership.user_id = authority.user_id
       AND membership.organization_id = target.id
       AND membership.status = 'active'
      WHERE target.id = target_organization
        AND target.tenant_id = target_tenant
        AND authority.user_id = (SELECT auth.uid())
        AND lower(authority.role::text) IN (
          'admin', 'owner', 'principal', 'org_admin', 'school_admin'
        )
    );
$$;

CREATE OR REPLACE FUNCTION app_private.can_admin_organization(
  target_organization uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.user_roles platform_role
      WHERE platform_role.user_id = (SELECT auth.uid())
        AND platform_role.role IN ('platform_admin', 'super_admin')
    )
    OR EXISTS (
      SELECT 1
      FROM public.organizations target
      JOIN public.user_roles authority
        ON authority.tenant_id = target.tenant_id
       AND authority.organization_id = target.id
      JOIN public.org_users membership
        ON membership.user_id = authority.user_id
       AND membership.organization_id = target.id
       AND membership.status = 'active'
      WHERE target.id = target_organization
        AND authority.user_id = (SELECT auth.uid())
        AND lower(authority.role::text) IN (
          'admin', 'owner', 'principal', 'org_admin', 'school_admin'
        )
    );
$$;

CREATE OR REPLACE FUNCTION app_private.can_manage_policy_template(
  target_organization uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.user_roles platform_role
      WHERE platform_role.user_id = (SELECT auth.uid())
        AND platform_role.role IN ('platform_admin', 'super_admin')
    )
    OR EXISTS (
      SELECT 1
      FROM public.organizations target
      JOIN public.user_roles authority
        ON authority.tenant_id = target.tenant_id
       AND authority.organization_id = target.id
      JOIN public.org_users membership
        ON membership.user_id = authority.user_id
       AND membership.organization_id = target.id
       AND membership.status = 'active'
      WHERE target.id = target_organization
        AND authority.user_id = (SELECT auth.uid())
        AND lower(authority.role::text) IN ('admin', 'owner')
    );
$$;

CREATE OR REPLACE FUNCTION app_private.is_active_org_member(
  target_organization uuid
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.org_users membership
    WHERE membership.user_id = (SELECT auth.uid())
      AND membership.organization_id = target_organization
      AND membership.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION app_private.can_manage_role_scope(uuid, uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app_private.can_admin_organization(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app_private.can_manage_policy_template(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app_private.is_active_org_member(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.can_manage_role_scope(uuid, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.can_admin_organization(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.can_manage_policy_template(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_active_org_member(uuid)
  TO authenticated;

-- Retain the historical signature only as a fail-closed compatibility stub.
-- All policy surfaces repaired below call a target-correlated private helper;
-- a forgotten legacy policy can no longer combine admin-A with membership-B.
CREATE OR REPLACE FUNCTION public.is_org_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT false
$$;
REVOKE ALL ON FUNCTION public.is_org_admin() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- user_roles: the authority role and target school now come from the SAME row.
-- A scoped school-A administrator can neither read nor mutate school-B roles.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;
DROP POLICY IF EXISTS user_roles_insert ON public.user_roles;
DROP POLICY IF EXISTS user_roles_update ON public.user_roles;
DROP POLICY IF EXISTS user_roles_delete ON public.user_roles;

CREATE POLICY user_roles_select ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR app_private.can_manage_role_scope(tenant_id, organization_id)
  );
CREATE POLICY user_roles_insert ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (
    app_private.can_manage_role_scope(tenant_id, organization_id)
  );
CREATE POLICY user_roles_update ON public.user_roles
  FOR UPDATE TO authenticated
  USING (app_private.can_manage_role_scope(tenant_id, organization_id))
  WITH CHECK (app_private.can_manage_role_scope(tenant_id, organization_id));
CREATE POLICY user_roles_delete ON public.user_roles
  FOR DELETE TO authenticated
  USING (app_private.can_manage_role_scope(tenant_id, organization_id));

-- org_users + billing contacts: membership in B no longer combines with admin
-- capability from A. The matching authority row must cover the target org.
DROP POLICY IF EXISTS org_users_admin ON public.org_users;
DROP POLICY IF EXISTS org_users_admin_select ON public.org_users;
DROP POLICY IF EXISTS org_users_member ON public.org_users;
DROP POLICY IF EXISTS org_users_select ON public.org_users;
DROP POLICY IF EXISTS org_users_admin_insert ON public.org_users;
DROP POLICY IF EXISTS org_users_admin_update ON public.org_users;
DROP POLICY IF EXISTS org_users_admin_delete ON public.org_users;

CREATE POLICY org_users_select ON public.org_users
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR app_private.can_admin_organization(organization_id)
  );
CREATE POLICY org_users_admin_insert ON public.org_users
  FOR INSERT TO authenticated
  WITH CHECK (app_private.can_admin_organization(organization_id));
CREATE POLICY org_users_admin_update ON public.org_users
  FOR UPDATE TO authenticated
  USING (app_private.can_admin_organization(organization_id))
  WITH CHECK (app_private.can_admin_organization(organization_id));
CREATE POLICY org_users_admin_delete ON public.org_users
  FOR DELETE TO authenticated
  USING (app_private.can_admin_organization(organization_id));

DROP POLICY IF EXISTS org_billing_contacts_write ON public.organization_billing_contacts;
DROP POLICY IF EXISTS org_billing_contacts_read ON public.organization_billing_contacts;
DROP POLICY IF EXISTS org_billing_contacts_write_insert ON public.organization_billing_contacts;
DROP POLICY IF EXISTS org_billing_contacts_write_update ON public.organization_billing_contacts;
DROP POLICY IF EXISTS org_billing_contacts_write_delete ON public.organization_billing_contacts;

CREATE POLICY org_billing_contacts_read ON public.organization_billing_contacts
  FOR SELECT TO authenticated
  USING (
    app_private.is_active_org_member(organization_id)
    OR app_private.can_admin_organization(organization_id)
  );
CREATE POLICY org_billing_contacts_write_insert ON public.organization_billing_contacts
  FOR INSERT TO authenticated
  WITH CHECK (app_private.can_admin_organization(organization_id));
CREATE POLICY org_billing_contacts_write_update ON public.organization_billing_contacts
  FOR UPDATE TO authenticated
  USING (app_private.can_admin_organization(organization_id))
  WITH CHECK (app_private.can_admin_organization(organization_id));
CREATE POLICY org_billing_contacts_write_delete ON public.organization_billing_contacts
  FOR DELETE TO authenticated
  USING (app_private.can_admin_organization(organization_id));

-- policy_templates: the role and organization predicates can no longer be
-- independently satisfied by unrelated rows. Inactive memberships also stop
-- granting reads.
DROP POLICY IF EXISTS policy_templates_admin_write ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_admin_write_insert ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_admin_write_update ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_admin_write_delete ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_select ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_insert ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_update ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_delete ON public.policy_templates;

CREATE POLICY policy_templates_select ON public.policy_templates
  FOR SELECT TO authenticated
  USING (
    organization_id IS NULL
    OR app_private.is_active_org_member(organization_id)
    OR app_private.can_manage_policy_template(organization_id)
  );
CREATE POLICY policy_templates_insert ON public.policy_templates
  FOR INSERT TO authenticated
  WITH CHECK (app_private.can_manage_policy_template(organization_id));
CREATE POLICY policy_templates_update ON public.policy_templates
  FOR UPDATE TO authenticated
  USING (app_private.can_manage_policy_template(organization_id))
  WITH CHECK (app_private.can_manage_policy_template(organization_id));
CREATE POLICY policy_templates_delete ON public.policy_templates
  FOR DELETE TO authenticated
  USING (app_private.can_manage_policy_template(organization_id));

-- ---------------------------------------------------------------------------
-- Durable per-recipient grade-release claims. This row is inserted before the
-- push and is the only idempotency arbiter; notification status is an outcome,
-- not a lock. Existing successful notifications are backfilled safely.
-- ---------------------------------------------------------------------------
CREATE TABLE public.grade_release_notification_claims (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.public_users(id) ON DELETE CASCADE,
  claimed_at timestamptz(6) NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, assessment_id, recipient_id)
);
CREATE INDEX idx_grade_release_claims_recipient
  ON public.grade_release_notification_claims (recipient_id, claimed_at DESC);

INSERT INTO public.grade_release_notification_claims
  (tenant_id, assessment_id, recipient_id, claimed_at)
SELECT DISTINCT
  notification.tenant_id,
  assessment.id,
  notification.recipient_id,
  COALESCE(notification.sent_at, notification.created_at, now())
FROM public.notifications notification
JOIN public.assessments assessment
  ON assessment.id::text = notification.metadata ->> 'assessment_id'
 AND assessment.tenant_id = notification.tenant_id
WHERE notification.tenant_id IS NOT NULL
  AND notification.deleted_at IS NULL
  AND notification.status IN ('sent', 'delivered', 'read')
  AND notification.metadata ->> 'type' = 'grade_release'
ON CONFLICT (tenant_id, assessment_id, recipient_id) DO NOTHING;

ALTER TABLE public.grade_release_notification_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.grade_release_notification_claims
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.grade_release_notification_claims
  TO service_role;

-- Executable postconditions: legacy authority is fully scoped, the four
-- affected policy surfaces no longer reference the global helper pair, and
-- every relation touched or created here retains RLS.
DO $assertions$
DECLARE
  table_name text;
  unsafe_policy text;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.user_roles role_row
    WHERE role_row.tenant_id IS NOT NULL
      AND role_row.organization_id IS NULL
      AND lower(role_row.role::text) IN (
        'admin', 'owner', 'principal', 'org_admin', 'school_admin'
      )
  ) THEN
    RAISE EXCEPTION
      'R122 organization cutover left a legacy admin role unscoped';
  END IF;

  SELECT string_agg(
    format('%I.%I', policy.tablename, policy.policyname),
    ', ' ORDER BY policy.tablename, policy.policyname
  )
  INTO unsafe_policy
  FROM pg_policies policy
  WHERE policy.schemaname = 'public'
    AND policy.tablename IN (
      'user_roles',
      'org_users',
      'organization_billing_contacts',
      'policy_templates'
    )
    AND (
      coalesce(policy.qual, '') || ' ' || coalesce(policy.with_check, '')
    ) ~ '(^|[^[:alnum:]_])(public[.])?is_org_admin[[:space:]]*[(][[:space:]]*[)]|user_org_ids[[:space:]]*[(]';

  IF unsafe_policy IS NOT NULL THEN
    RAISE EXCEPTION
      'R122 organization policies still use global authority: %', unsafe_policy;
  END IF;

  IF public.is_org_admin() IS DISTINCT FROM false THEN
    RAISE EXCEPTION
      'R122 global is_org_admin compatibility signature is not fail closed';
  END IF;

  FOREACH table_name IN ARRAY ARRAY[
    'user_roles',
    'org_users',
    'organization_billing_contacts',
    'policy_templates',
    'grade_release_notification_claims'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_class relation
      JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
      WHERE namespace.nspname = 'public'
        AND relation.relname = table_name
        AND relation.relrowsecurity
    ) THEN
      RAISE EXCEPTION 'R122 relation lacks RLS: public.%', table_name;
    END IF;
  END LOOP;

  IF NOT has_schema_privilege('authenticated', 'app_private', 'USAGE')
     OR NOT has_function_privilege(
       'authenticated',
       'app_private.can_admin_organization(uuid)',
       'EXECUTE'
     ) THEN
    RAISE EXCEPTION
      'R122 authenticated policy evaluation cannot use private org helpers';
  END IF;
END
$assertions$;

COMMIT;

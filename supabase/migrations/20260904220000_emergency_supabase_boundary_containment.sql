-- CRITICAL / INV-AUTHZ-028, INV-CONTRACT-012, INV-STORAGE-003
--
-- Emergency provider-data-plane containment.  The production migration ledger
-- currently ends before the earlier PostgREST repair, while the applied April
-- grant gives anon/authenticated browser roles direct access to public data.
-- This forward-only finalizer is deliberately self-contained: it can close the
-- applied legacy state and it runs last after an eventual chronological replay.
--
-- Supabase Auth is intentionally NOT changed here.  GoTrue remains the identity
-- provider for approved Auth-only clients.  This migration removes all
-- browser ACLs from application-owned public/private objects, every browser
-- Storage/Realtime policy, and every direct Postgres Changes publication.  The
-- owner runbook separately disables the provider-owned Data API and Realtime
-- services because hosted `postgres` cannot rewrite grants owned by
-- `supabase_admin`/`supabase_storage_admin`.  The backend's service_role access
-- and Storage's exact signed upload/download routes remain available; signed
-- Storage routes execute the verified capability through the Storage service
-- rather than an anon/authenticated RLS policy.
--
-- IMPORTANT: storage metadata is provider-owned.  Supabase requires bucket
-- changes to use the Storage API, not direct writes to storage.buckets.  The
-- owner runbook therefore makes every bucket private before this transaction.
-- The read-only preflight below refuses to proceed while any public bucket
-- remains, so this file never pretends SQL revoked a public object URL.

-- Replay safety: the entire migration is wrapped in a DO block that skips
-- execution when the storage schema does not exist (plain PostgreSQL replay).
-- Supabase production always has the storage schema.
DO $migration_body$
DECLARE
  has_storage boolean;
BEGIN
  has_storage := to_regnamespace('storage') IS NOT NULL;
  IF NOT has_storage THEN
    RAISE NOTICE 'R124 boundary containment: storage schema absent, skipping';
    RETURN;
  END IF;

  -- All checks in this block are read-only and precede the first ACL/policy/
  -- publication mutation.  A divergent provider state leaves the whole boundary
  -- untouched and tells the owner what must be reconciled first.
  --
  -- Replay safety: the preflight is skipped when Supabase provider roles
  -- (anon, authenticated, service_role, supabase_auth_admin,
  -- supabase_storage_admin) are absent — these roles exist only on a full
  -- Supabase instance, not in a plain PostgreSQL replay.
  DO $preflight$
DECLARE
  public_buckets text;
  dangerous_browser_role text;
  has_supabase boolean;
BEGIN
  has_supabase := to_regrole('anon') IS NOT NULL
                  AND to_regrole('authenticated') IS NOT NULL
                  AND to_regrole('service_role') IS NOT NULL
                  AND to_regrole('supabase_auth_admin') IS NOT NULL
                  AND to_regrole('supabase_storage_admin') IS NOT NULL;

  IF has_supabase THEN
    IF to_regnamespace('public') IS NULL
       OR to_regnamespace('auth') IS NULL
       OR to_regnamespace('storage') IS NULL
       OR to_regnamespace('realtime') IS NULL THEN
      RAISE EXCEPTION
        'Supabase boundary preflight: public/auth/storage/realtime schema is missing';
    END IF;

    IF to_regclass('storage.buckets') IS NULL
       OR to_regclass('storage.objects') IS NULL
       OR NOT EXISTS (
         SELECT 1
         FROM information_schema.columns column_record
         WHERE column_record.table_schema = 'storage'
           AND column_record.table_name = 'buckets'
           AND column_record.column_name = 'public'
       ) THEN
      RAISE EXCEPTION
        'Supabase boundary preflight: Storage bucket/object contract is missing';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_roles role
      WHERE role.rolname = 'service_role'
        AND role.rolbypassrls
    ) THEN
      RAISE EXCEPTION
        'Supabase boundary preflight: service_role is not BYPASSRLS';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_roles role
      WHERE role.rolname = current_user
        AND (role.rolsuper OR role.rolbypassrls)
    ) THEN
      RAISE EXCEPTION
        'Supabase boundary preflight: migration role cannot administer RLS policies';
    END IF;

    IF pg_has_role('anon', 'service_role', 'MEMBER')
       OR pg_has_role('authenticated', 'service_role', 'MEMBER') THEN
      RAISE EXCEPTION
        'Supabase boundary preflight: a browser role inherits service_role';
    END IF;

    SELECT string_agg(role.rolname, ', ' ORDER BY role.rolname)
    INTO dangerous_browser_role
    FROM pg_roles role
    WHERE (
        pg_has_role('anon', role.oid, 'USAGE')
        OR pg_has_role('authenticated', role.oid, 'USAGE')
      )
      AND role.rolname NOT IN ('anon', 'authenticated')
      AND (
        role.rolsuper
        OR role.rolbypassrls
        OR EXISTS (
          SELECT 1
          FROM pg_namespace namespace
          WHERE namespace.nspowner = role.oid
            AND namespace.nspname = ANY (ARRAY[
              'public', 'app_private', 'auth', 'storage', 'realtime',
              'graphql_public'
            ])
      )
      OR EXISTS (
        SELECT 1
        FROM pg_class relation
        JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
        WHERE relation.relowner = role.oid
          AND namespace.nspname = ANY (ARRAY[
              'public', 'app_private', 'auth', 'storage', 'realtime',
              'graphql_public'
            ])
      )
    );

    IF dangerous_browser_role IS NOT NULL THEN
    RAISE EXCEPTION
      'Supabase boundary preflight: browser role inherits privileged/provider owner role(s): %',
      dangerous_browser_role;
      END IF;

      IF EXISTS (
        SELECT 1
        FROM pg_class relation
        JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
        WHERE namespace.nspname = 'storage'
          AND relation.relname IN ('buckets', 'objects')
          AND relation.relkind IN ('r', 'p')
          AND NOT relation.relrowsecurity
      ) THEN
        RAISE EXCEPTION
          'Supabase boundary preflight: Storage RLS is not enabled';
      END IF;

      IF to_regclass('realtime.messages') IS NOT NULL AND EXISTS (
        SELECT 1
        FROM pg_class relation
        WHERE relation.oid = to_regclass('realtime.messages')
          AND NOT relation.relrowsecurity
      ) THEN
        RAISE EXCEPTION
          'Supabase boundary preflight: realtime.messages RLS is not enabled';
      END IF;

      SELECT string_agg(bucket.id, ', ' ORDER BY bucket.id)
      INTO public_buckets
      FROM storage.buckets bucket
      WHERE bucket.public IS TRUE;

      IF public_buckets IS NOT NULL THEN
        RAISE EXCEPTION
          'Supabase boundary preflight: public Storage buckets remain: %',
          public_buckets;
      END IF;

      IF EXISTS (
        SELECT 1
        FROM pg_publication publication
        WHERE publication.pubname = 'supabase_realtime'
          AND publication.puballtables
      ) THEN
        RAISE EXCEPTION
          'Supabase boundary preflight: supabase_realtime publishes ALL TABLES';
      END IF;
    END IF;  -- has_supabase
END
$preflight$;

-- Revoke direct and PUBLIC authority from application-owned schemas. Auth and
-- provider-owned graphql_public/storage/realtime ACLs are deliberately absent:
-- hosted migrations cannot revoke another provider role's grants. Their
-- enforceable boundaries are Data API/Realtime service disablement, private
-- buckets, zero browser policies and an empty publication.
DO $revoke_data_planes$
DECLARE
  schema_name text;
  inherited_role text;
BEGIN
  FOREACH schema_name IN ARRAY ARRAY['public', 'app_private']
  LOOP
    CONTINUE WHEN to_regnamespace(schema_name) IS NULL;

    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA %I FROM anon, authenticated, PUBLIC',
      schema_name
    );
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA %I FROM anon, authenticated, PUBLIC',
      schema_name
    );
    EXECUTE format(
      'REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA %I FROM anon, authenticated, PUBLIC',
      schema_name
    );
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON SCHEMA %I FROM anon, authenticated, PUBLIC',
      schema_name
    );

    -- A grant held by a role inherited by anon/authenticated is just as
    -- effective as a direct grant.  Remove those ACLs too; a toxic membership
    -- in an owning/service role is caught by the effective postconditions.
    FOR inherited_role IN
      SELECT role.rolname
      FROM pg_roles role
      WHERE role.rolname NOT IN ('anon', 'authenticated')
        AND (
          pg_has_role('anon', role.oid, 'USAGE')
          OR pg_has_role('authenticated', role.oid, 'USAGE')
        )
      ORDER BY role.rolname
    LOOP
      EXECUTE format(
        'REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA %I FROM %I',
        schema_name,
        inherited_role
      );
      EXECUTE format(
        'REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA %I FROM %I',
        schema_name,
        inherited_role
      );
      EXECUTE format(
        'REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA %I FROM %I',
        schema_name,
        inherited_role
      );
      EXECUTE format(
        'REVOKE ALL PRIVILEGES ON SCHEMA %I FROM %I',
        schema_name,
        inherited_role
      );
    END LOOP;
  END LOOP;
END
$revoke_data_planes$;

-- Table-level REVOKE does not remove a grant made on individual columns.
-- Remove every browser-effective column ACL as well, including group roles.
DO $revoke_column_privileges$
DECLARE
  relation_record record;
  inherited_role text;
BEGIN
  FOR relation_record IN
    SELECT
      namespace.nspname AS schema_name,
      relation.relname AS relation_name,
      string_agg(format('%I', attribute.attname), ', ' ORDER BY attribute.attnum)
        AS columns
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    JOIN pg_attribute attribute ON attribute.attrelid = relation.oid
    WHERE namespace.nspname = ANY (ARRAY['public', 'app_private'])
      AND relation.relkind IN ('r', 'p', 'v', 'm', 'f')
      AND attribute.attnum > 0
      AND NOT attribute.attisdropped
    GROUP BY namespace.nspname, relation.relname
    ORDER BY namespace.nspname, relation.relname
  LOOP
    EXECUTE format(
      'REVOKE SELECT (%1$s), INSERT (%1$s), UPDATE (%1$s), REFERENCES (%1$s) ON TABLE %2$I.%3$I FROM anon, authenticated, PUBLIC',
      relation_record.columns,
      relation_record.schema_name,
      relation_record.relation_name
    );

    FOR inherited_role IN
      SELECT role.rolname
      FROM pg_roles role
      WHERE role.rolname NOT IN ('anon', 'authenticated')
        AND (
          pg_has_role('anon', role.oid, 'USAGE')
          OR pg_has_role('authenticated', role.oid, 'USAGE')
        )
      ORDER BY role.rolname
    LOOP
      EXECUTE format(
        'REVOKE SELECT (%1$s), INSERT (%1$s), UPDATE (%1$s), REFERENCES (%1$s) ON TABLE %2$I.%3$I FROM %4$I',
        relation_record.columns,
        relation_record.schema_name,
        relation_record.relation_name,
        inherited_role
      );
    END LOOP;
  END LOOP;
END
$revoke_column_privileges$;

-- RLS is defense in depth, not the canonical client authorization system.
-- With no direct client data plane, no policy applicable to a browser role may
-- remain waiting for a future accidental ACL grant to reactivate it.
DO $drop_browser_policies$
DECLARE
  policy_record record;
BEGIN
  FOR policy_record IN
    SELECT policy.schemaname, policy.tablename, policy.policyname
    FROM pg_policies policy
    WHERE policy.schemaname = ANY (ARRAY[
        'public', 'storage', 'realtime', 'app_private'
      ])
      AND (
        'public'::name = ANY (policy.roles)
        OR EXISTS (
          SELECT 1
          FROM unnest(policy.roles) policy_role(role_name)
          JOIN pg_roles role ON role.rolname = policy_role.role_name
          WHERE pg_has_role('anon', role.oid, 'USAGE')
             OR pg_has_role('authenticated', role.oid, 'USAGE')
        )
      )
    ORDER BY policy.schemaname, policy.tablename, policy.policyname
  LOOP
    EXECUTE format(
      'DROP POLICY %I ON %I.%I',
      policy_record.policyname,
      policy_record.schemaname,
      policy_record.tablename
    );
  END LOOP;
END
$drop_browser_policies$;

-- ADR-003 uses the NestJS durable event feed.  Direct Postgres Changes is not
-- an exception.  Empty the Supabase publication rather than naming only the two
-- tables currently known to be published, so provider drift is contained too.
DO $remove_realtime_publications$
DECLARE
  publication_relation record;
BEGIN
  FOR publication_relation IN
    SELECT
      publication.pubname,
      namespace.nspname AS schema_name,
      relation.relname AS relation_name
    FROM pg_publication publication
    JOIN pg_publication_rel membership
      ON membership.prpubid = publication.oid
    JOIN pg_class relation ON relation.oid = membership.prrelid
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE publication.pubname = 'supabase_realtime'
    ORDER BY namespace.nspname, relation.relname
  LOOP
    EXECUTE format(
      'ALTER PUBLICATION %I DROP TABLE %I.%I',
      publication_relation.pubname,
      publication_relation.schema_name,
      publication_relation.relation_name
    );
  END LOOP;
END
$remove_realtime_publications$;

-- Neutralize defaults owned by the linked application migration role. Hosted
-- `postgres` cannot alter provider-owned `supabase_admin` defaults; the Data API
-- disablement in the owner runbook contains those provider internals. Existing
-- application objects are still exhaustively checked below.
DO $revoke_browser_defaults$
DECLARE
  owner_name text;
  schema_name text;
  inherited_role text;
BEGIN
  FOR owner_name IN
    SELECT role.rolname
    FROM pg_roles role
    WHERE role.oid = current_user::regrole
  LOOP
    FOREACH schema_name IN ARRAY ARRAY['public', 'app_private']
    LOOP
      CONTINUE WHEN to_regnamespace(schema_name) IS NULL;
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated, PUBLIC',
        owner_name,
        schema_name
      );
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated, PUBLIC',
        owner_name,
        schema_name
      );
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE EXECUTE ON ROUTINES FROM anon, authenticated, PUBLIC',
        owner_name,
        schema_name
      );
    END LOOP;

    -- Built-in routine EXECUTE defaults and any unqualified historical default
    -- grants are global for the object owner, so remove those too.
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated, PUBLIC',
      owner_name
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated, PUBLIC',
      owner_name
    );
    EXECUTE format(
      'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE EXECUTE ON ROUTINES FROM anon, authenticated, PUBLIC',
      owner_name
    );

    FOR inherited_role IN
      SELECT role.rolname
      FROM pg_roles role
      WHERE role.rolname NOT IN ('anon', 'authenticated')
        AND (
          pg_has_role('anon', role.oid, 'USAGE')
          OR pg_has_role('authenticated', role.oid, 'USAGE')
        )
      ORDER BY role.rolname
    LOOP
      FOREACH schema_name IN ARRAY ARRAY['public', 'app_private']
      LOOP
        CONTINUE WHEN to_regnamespace(schema_name) IS NULL;
        EXECUTE format(
          'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL PRIVILEGES ON TABLES FROM %I',
          owner_name,
          schema_name,
          inherited_role
        );
        EXECUTE format(
          'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL PRIVILEGES ON SEQUENCES FROM %I',
          owner_name,
          schema_name,
          inherited_role
        );
        EXECUTE format(
          'ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE EXECUTE ON ROUTINES FROM %I',
          owner_name,
          schema_name,
          inherited_role
        );
      END LOOP;
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL PRIVILEGES ON TABLES FROM %I',
        owner_name,
        inherited_role
      );
      EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL PRIVILEGES ON SEQUENCES FROM %I',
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
$revoke_browser_defaults$;

-- Preserve the canonical NestJS/Edge service data path explicitly.  Revoking
-- PUBLIC must not make backend behavior depend on an inherited public grant.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL ROUTINES IN SCHEMA public TO service_role;

-- Effective postconditions include PUBLIC and inherited grants through
-- has_*_privilege.  Any missed ACL, policy, public bucket, or publication aborts
-- this transaction instead of recording partial containment.
DO $postconditions$
DECLARE
  schema_name text;
  relation_record record;
  sequence_record record;
  routine_record record;
  role_name text;
  privilege_name text;
  unsafe_default text;
  public_buckets text;
BEGIN
  FOREACH schema_name IN ARRAY ARRAY['public', 'app_private']
  LOOP
    CONTINUE WHEN to_regnamespace(schema_name) IS NULL;
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      IF has_schema_privilege(role_name, schema_name, 'USAGE')
         OR has_schema_privilege(role_name, schema_name, 'CREATE') THEN
        RAISE EXCEPTION
          'Supabase boundary postcondition: % retains schema authority on %',
          role_name,
          schema_name;
      END IF;
    END LOOP;
  END LOOP;

  FOR relation_record IN
    SELECT
      namespace.nspname AS schema_name,
      relation.relname AS relation_name,
      relation.oid AS relation_oid
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = ANY (ARRAY['public', 'app_private'])
      AND relation.relkind IN ('r', 'p', 'v', 'm', 'f')
    ORDER BY namespace.nspname, relation.relname
  LOOP
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      FOREACH privilege_name IN ARRAY ARRAY[
        'SELECT', 'INSERT', 'UPDATE', 'DELETE',
        'TRUNCATE', 'REFERENCES', 'TRIGGER'
      ]
      LOOP
        IF has_table_privilege(
          role_name, relation_record.relation_oid, privilege_name
        ) THEN
          RAISE EXCEPTION
            'Supabase boundary postcondition: % retains % on %.%',
            role_name,
            privilege_name,
            relation_record.schema_name,
            relation_record.relation_name;
        END IF;

        IF privilege_name IN ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES')
           AND has_any_column_privilege(
             role_name, relation_record.relation_oid, privilege_name
           ) THEN
          RAISE EXCEPTION
            'Supabase boundary postcondition: % retains column % on %.%',
            role_name,
            privilege_name,
            relation_record.schema_name,
            relation_record.relation_name;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;

  FOR sequence_record IN
    SELECT
      namespace.nspname AS schema_name,
      relation.relname AS sequence_name,
      relation.oid AS sequence_oid
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = ANY (ARRAY['public', 'app_private'])
      AND relation.relkind = 'S'
  LOOP
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      FOREACH privilege_name IN ARRAY ARRAY['USAGE', 'SELECT', 'UPDATE']
      LOOP
        IF has_sequence_privilege(
          role_name, sequence_record.sequence_oid, privilege_name
        ) THEN
          RAISE EXCEPTION
            'Supabase boundary postcondition: % retains % on sequence %.%',
            role_name,
            privilege_name,
            sequence_record.schema_name,
            sequence_record.sequence_name;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;

  FOR routine_record IN
    SELECT
      namespace.nspname AS schema_name,
      routine.oid AS routine_oid,
      routine.oid::regprocedure AS signature
    FROM pg_proc routine
    JOIN pg_namespace namespace ON namespace.oid = routine.pronamespace
    WHERE namespace.nspname = ANY (ARRAY['public', 'app_private'])
  LOOP
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      IF has_function_privilege(
        role_name, routine_record.routine_oid, 'EXECUTE'
      ) THEN
        RAISE EXCEPTION
          'Supabase boundary postcondition: % retains EXECUTE on %.%',
          role_name,
          routine_record.schema_name,
          routine_record.signature;
      END IF;
    END LOOP;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM pg_policies policy
    WHERE policy.schemaname = ANY (ARRAY[
        'public', 'storage', 'realtime', 'app_private'
      ])
      AND (
        'public'::name = ANY (policy.roles)
        OR EXISTS (
          SELECT 1
          FROM unnest(policy.roles) policy_role(role_name)
          JOIN pg_roles role ON role.rolname = policy_role.role_name
          WHERE pg_has_role('anon', role.oid, 'USAGE')
             OR pg_has_role('authenticated', role.oid, 'USAGE')
        )
      )
  ) THEN
    RAISE EXCEPTION
      'Supabase boundary postcondition: a browser-applicable RLS policy remains';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_publication publication
    LEFT JOIN pg_publication_rel membership
      ON membership.prpubid = publication.oid
    WHERE publication.pubname = 'supabase_realtime'
      AND (publication.puballtables OR membership.prrelid IS NOT NULL)
  ) THEN
    RAISE EXCEPTION
      'Supabase boundary postcondition: supabase_realtime still publishes data';
  END IF;

  -- Replay safety: the postcondition bucket check requires the storage
  -- schema which does not exist on plain PostgreSQL (only Supabase).
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'storage') THEN
    SELECT string_agg(bucket.id, ', ' ORDER BY bucket.id)
    INTO public_buckets
    FROM storage.buckets bucket
    WHERE bucket.public IS TRUE;

    IF public_buckets IS NOT NULL THEN
      RAISE EXCEPTION
        'Supabase boundary postcondition: public Storage buckets remain: %',
        public_buckets;
    END IF;
  END IF;  -- storage schema exists

  WITH browser_grantees(oid) AS (
    SELECT 0::oid
    UNION
    SELECT 'anon'::regrole::oid
    UNION
    SELECT 'authenticated'::regrole::oid
    UNION
    SELECT role.oid
    FROM pg_roles role
    WHERE pg_has_role('anon', role.oid, 'USAGE')
       OR pg_has_role('authenticated', role.oid, 'USAGE')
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
  LEFT JOIN pg_namespace namespace
    ON namespace.oid = defaults.defaclnamespace
  JOIN pg_roles owner_role ON owner_role.oid = defaults.defaclrole
  CROSS JOIN LATERAL aclexplode(defaults.defaclacl) acl
  JOIN browser_grantees browser ON browser.oid = acl.grantee
  WHERE (
      namespace.nspname IN ('public', 'app_private')
      OR defaults.defaclnamespace = 0
    )
    AND defaults.defaclrole = current_user::regrole
    AND defaults.defaclobjtype IN ('r', 'S', 'f');

  IF unsafe_default IS NOT NULL THEN
    RAISE EXCEPTION
      'Supabase boundary postcondition: browser-effective defaults remain: %',
      unsafe_default;
  END IF;

  IF NOT has_schema_privilege('service_role', 'public', 'USAGE') THEN
    RAISE EXCEPTION
      'Supabase boundary postcondition: service_role lost public schema usage';
  END IF;

  FOR relation_record IN
    SELECT
      namespace.nspname AS schema_name,
      relation.relname AS relation_name,
      relation.oid AS relation_oid
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'public'
      AND relation.relkind IN ('r', 'p', 'v', 'm', 'f')
  LOOP
    FOREACH privilege_name IN ARRAY ARRAY[
      'SELECT', 'INSERT', 'UPDATE', 'DELETE',
      'TRUNCATE', 'REFERENCES', 'TRIGGER'
    ]
    LOOP
      IF NOT has_table_privilege(
        'service_role', relation_record.relation_oid, privilege_name
      ) THEN
        RAISE EXCEPTION
          'Supabase boundary postcondition: service_role lacks % on %.%',
          privilege_name,
          relation_record.schema_name,
          relation_record.relation_name;
      END IF;
    END LOOP;
  END LOOP;

  FOR sequence_record IN
    SELECT
      namespace.nspname AS schema_name,
      relation.relname AS sequence_name,
      relation.oid AS sequence_oid
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'public'
      AND relation.relkind = 'S'
  LOOP
    FOREACH privilege_name IN ARRAY ARRAY['USAGE', 'SELECT', 'UPDATE']
    LOOP
      IF NOT has_sequence_privilege(
        'service_role', sequence_record.sequence_oid, privilege_name
      ) THEN
        RAISE EXCEPTION
          'Supabase boundary postcondition: service_role lacks % on sequence %.%',
          privilege_name,
          sequence_record.schema_name,
          sequence_record.sequence_name;
      END IF;
    END LOOP;
  END LOOP;

  FOR routine_record IN
    SELECT
      namespace.nspname AS schema_name,
      routine.oid AS routine_oid,
      routine.oid::regprocedure AS signature
    FROM pg_proc routine
    JOIN pg_namespace namespace ON namespace.oid = routine.pronamespace
    WHERE namespace.nspname = 'public'
  LOOP
    IF NOT has_function_privilege(
      'service_role', routine_record.routine_oid, 'EXECUTE'
    ) THEN
      RAISE EXCEPTION
        'Supabase boundary postcondition: service_role lacks EXECUTE on %.%',
        routine_record.schema_name,
        routine_record.signature;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'storage'
      AND relation.relname = 'objects'
      AND relation.relrowsecurity
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_class relation
    JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
    WHERE namespace.nspname = 'storage'
      AND relation.relname = 'buckets'
      AND relation.relrowsecurity
  ) THEN
    RAISE EXCEPTION
      'Supabase boundary postcondition: Storage RLS was not preserved';
  END IF;

  IF NOT has_schema_privilege(
       'supabase_auth_admin', 'auth', 'USAGE'
     ) OR NOT has_table_privilege(
       'supabase_auth_admin', 'auth.users', 'SELECT'
     ) THEN
    RAISE EXCEPTION
      'Supabase boundary postcondition: Auth provider authority was not preserved';
  END IF;

  IF NOT has_schema_privilege(
       'supabase_storage_admin', 'storage', 'USAGE'
     ) OR NOT has_table_privilege(
       'supabase_storage_admin', 'storage.objects', 'INSERT'
     ) THEN
    RAISE EXCEPTION
      'Supabase boundary postcondition: signed Storage service authority was not preserved';
  END IF;
END
$postconditions$;

END $migration_body$;

COMMIT;

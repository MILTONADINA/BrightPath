import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const boundaryMigration =
  '20260904220000_emergency_supabase_boundary_containment.sql';
const organizationMigration =
  '20260822010000_r122_org_scope_and_grade_release_claims.sql';

const AUTHENTICATED_GRANTS = new Map();
const ANON_SELECT_TABLES = new Set();

function stripComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ');
}

function normalizeTable(raw) {
  return raw
    .trim()
    .replace(/^ONLY\s+/i, '')
    .replace(/^public\./i, '')
    .replaceAll('"', '')
    .trim();
}

function parseBrowserGrants(fileName, sql) {
  const grants = [];
  const clean = stripComments(sql);
  const pattern =
    /\bGRANT\s+((?:(?:SELECT|INSERT|UPDATE|DELETE|TRUNCATE|REFERENCES|TRIGGER|ALL(?:\s+PRIVILEGES)?)\s*(?:,\s*)?)+)\s+ON\s+([\s\S]*?)\s+TO\s+([^;]+);/gi;

  for (const match of clean.matchAll(pattern)) {
    const objectSpec = match[2].trim();
    if (
      /^(?:ALL\s+)?(?:SEQUENCES?|FUNCTIONS?|ROUTINES?|PROCEDURES?|SCHEMA)\b/i
        .test(objectSpec) ||
      /^ALL\s+TABLES\s+IN\s+SCHEMA\b/i.test(objectSpec)
    ) {
      continue;
    }
    const privileges = new Set(
      match[1]
        .split(',')
        .map((value) =>
          value.trim().toUpperCase().replace(/\s+PRIVILEGES$/, '')
        )
        .filter(Boolean),
    );
    const tables = objectSpec
      .replace(/^TABLE\s+/i, '')
      .split(',')
      .map(normalizeTable)
      .filter(Boolean);
    const roles = match[3]
      .replace(/\s+WITH\s+GRANT\s+OPTION\s*$/i, '')
      .split(',')
      .map((value) => value.trim().replaceAll('"', '').toLowerCase());
    for (const role of roles) {
      for (const table of tables) {
        grants.push({ fileName, privileges, role, table });
      }
    }
  }
  return grants;
}

async function migrationFiles() {
  return (await readdir(migrations))
    .filter((name) => /^\d{14}_.+\.sql$/.test(name))
    .sort();
}

test('the full corpus is walked and every post-repair browser grant is classified', async () => {
  const files = await migrationFiles();
  assert.ok(files.includes(boundaryMigration));
  assert.ok(files.length > 150, 'the detector must inspect the migration corpus');

  const grants = [];
  let historicalGrantCount = 0;
  let historicalSchemaWideGrantCount = 0;
  for (const fileName of files) {
    const sql = await readFile(join(migrations, fileName), 'utf8');
    const parsed = parseBrowserGrants(fileName, sql);
    if (fileName < boundaryMigration) {
      historicalGrantCount += parsed.length;
      historicalSchemaWideGrantCount += [
        ...stripComments(sql).matchAll(
          /\bGRANT\b[\s\S]*?\bON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\b[\s\S]*?\bTO\s+(?:anon|authenticated|PUBLIC)\b/gi,
        ),
      ].length;
      continue;
    }
    const clean = stripComments(sql);
    assert.doesNotMatch(
      clean,
      /\bGRANT\b[^;]*\bON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\b[^;]*\bTO\s+"?(?:anon|authenticated|PUBLIC)"?\b/i,
      `${fileName} must not grant a browser role schema-wide table access`,
    );
    assert.doesNotMatch(
      clean,
      /ALTER\s+DEFAULT\s+PRIVILEGES[^;]*GRANT[^;]*ON\s+(?:TABLES|SEQUENCES|FUNCTIONS|ROUTINES)[^;]*TO\s+"?(?:anon|authenticated|PUBLIC)"?\b/i,
      `${fileName} must not grant browser access by default`,
    );
    assert.doesNotMatch(
      clean,
      /\bGRANT\s+(?:USAGE|SELECT|UPDATE|ALL(?:\s+PRIVILEGES)?)(?:\s*,\s*(?:USAGE|SELECT|UPDATE))*\s+ON(?:\s+ALL)?\s+SEQUENCES?\b[^;]*\bTO\s+"?(?:anon|authenticated|PUBLIC)"?\b/i,
      `${fileName} must not grant browser sequence access`,
    );
    assert.doesNotMatch(
      clean,
      /\bGRANT\s+EXECUTE\s+ON(?:\s+ALL)?\s+(?:FUNCTIONS?|ROUTINES?|PROCEDURES?)\s+(?:IN\s+SCHEMA\s+)?(?:public|graphql_public|storage|realtime)\b[^;]*\bTO\s+"?(?:anon|authenticated|PUBLIC)"?\b/i,
      `${fileName} must not expose a provider routine to a browser role`,
    );
    assert.doesNotMatch(
      clean,
      /\bGRANT\b[^;]*\bON\s+SCHEMA\s+(?:public|graphql_public|storage|realtime)\b[^;]*\bTO\s+"?(?:anon|authenticated|PUBLIC)"?\b/i,
      `${fileName} must not restore a browser data-plane schema grant`,
    );
    assert.doesNotMatch(
      clean,
      /ALTER\s+PUBLICATION\s+"?supabase_realtime"?\s+ADD\s+TABLE/i,
      `${fileName} must not restore direct Postgres Changes`,
    );
    assert.doesNotMatch(
      clean,
      /\bGRANT\b[^;]*\([^)]*\)[^;]*\bON\b[^;]*\bTO\s+"?(?:anon|authenticated|PUBLIC)"?\b/i,
      `${fileName} must not add an unclassified browser column grant`,
    );
    for (const statement of clean.split(';')) {
      if (
        /\bGRANT\b/i.test(statement) &&
        /\bTO\s+"?(?:anon|authenticated)"?\b/i.test(statement) &&
        !/\bON\b/i.test(statement)
      ) {
        assert.fail(
          `${fileName} grants inherited role membership to a browser role`,
        );
      }
    }
    grants.push(...parsed);
  }

  assert.ok(
    historicalGrantCount > 0,
    'the ratchet must observe (not silently skip) legacy browser grants',
  );
  assert.ok(
    historicalSchemaWideGrantCount > 0,
    'the corpus must contain the historical schema-wide grant this cutover closes',
  );
  const boundarySql = stripComments(
    await readFile(join(migrations, boundaryMigration), 'utf8'),
  );
  assert.match(
    boundarySql,
    /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+%I\s+FROM\s+anon\s*,\s*authenticated\s*,\s*PUBLIC/i,
    'the boundary must neutralize all historical table grants itself',
  );
  assert.match(
    boundarySql,
    /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+ALL\s+SEQUENCES\s+IN\s+SCHEMA\s+%I\s+FROM\s+anon\s*,\s*authenticated\s*,\s*PUBLIC/i,
  );
  assert.match(
    boundarySql,
    /REVOKE\s+EXECUTE\s+ON\s+ALL\s+ROUTINES\s+IN\s+SCHEMA\s+%I\s+FROM\s+anon\s*,\s*authenticated\s*,\s*PUBLIC/i,
  );
  assert.match(
    boundarySql,
    /ALTER\s+DEFAULT\s+PRIVILEGES\s+FOR\s+ROLE\s+%I\s+IN\s+SCHEMA\s+%I\s+REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+TABLES/i,
    'default ACL repair must target each actual object owner',
  );
  // service_role grants (e.g., BFF session tables) bypass RLS by design and
  // are not browser-facing; only assert on browser roles.
  const browserGrants = grants.filter((g) => g.role !== 'service_role');
  assert.equal(
    browserGrants.length,
    0,
    'the final boundary has no browser grants',
  );
  for (const grant of browserGrants) {
    if (grant.role === 'public') {
      assert.fail(
        `${grant.fileName} grants ${grant.table} to PUBLIC; name the browser role`,
      );
    }
    if (grant.role === 'authenticated') {
      const allowed = AUTHENTICATED_GRANTS.get(grant.table);
      assert.ok(
        allowed,
        `${grant.fileName} grants authenticated access to non-auth table ${grant.table}`,
      );
      assert.deepEqual([...grant.privileges], [...allowed]);
    } else if (grant.role === 'anon') {
      assert.ok(
        ANON_SELECT_TABLES.has(grant.table),
        `${grant.fileName} grants anon access to non-public table ${grant.table}`,
      );
      assert.deepEqual([...grant.privileges], ['SELECT']);
    } else {
      assert.fail(
        `${grant.fileName} grants ${grant.table} to unaudited role ${grant.role}`,
      );
    }
  }
});

test('the grant detector rejects the previously invisible tenant-table bypass', () => {
  const fixture = `
    CREATE TABLE public.x (tenant_id uuid NOT NULL);
    ALTER TABLE public.x ENABLE ROW LEVEL SECURITY;
    CREATE POLICY x_tenant_iso ON public.x FOR ALL
      USING (tenant_id = public.get_user_tenant_id());
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.x TO authenticated;
  `;
  const [grant] = parseBrowserGrants('20990101000000_x.sql', fixture);
  assert.equal(grant.table, 'x');
  assert.equal(grant.role, 'authenticated');
  assert.equal(AUTHENTICATED_GRANTS.has(grant.table), false);

  const [allGrant] = parseBrowserGrants(
    '20990101000001_all.sql',
    'GRANT ALL PRIVILEGES ON TABLE public.y TO "authenticated";',
  );
  assert.equal(allGrant.table, 'y');
  assert.equal(allGrant.role, 'authenticated');
  assert.deepEqual([...allGrant.privileges], ['ALL']);

  const [indirectGrant] = parseBrowserGrants(
    '20990101000002_group.sql',
    'GRANT SELECT ON public.z TO browser_parent;',
  );
  assert.equal(indirectGrant.role, 'browser_parent');
});

test('final containment restores no direct data or Realtime exception', async () => {
  const sql = await readFile(join(migrations, boundaryMigration), 'utf8');
  assert.doesNotMatch(
    sql,
    /GRANT\s+(?:SELECT|INSERT|UPDATE|DELETE)[^;]*(?:anon|authenticated)/i,
  );
  assert.match(
    sql,
    /ALTER PUBLICATION %I DROP TABLE %I\.%I/i,
  );
  assert.match(
    sql,
    /ARRAY\['public', 'app_private'\]/i,
  );
  assert.match(
    sql,
    /hosted `postgres` cannot rewrite grants owned by[\s\S]*?`supabase_admin`\/`supabase_storage_admin`/i,
  );
  assert.match(
    sql,
    /Supabase Auth is intentionally NOT changed here/i,
  );
});

test('the finalizer encodes every owner precondition before cutover', async () => {
  const boundary = stripComments(
    await readFile(join(migrations, boundaryMigration), 'utf8'),
  );
  const organization = stripComments(
    await readFile(join(migrations, organizationMigration), 'utf8'),
  );

  assert.equal((boundary.match(/\bBEGIN\s*;/gi) ?? []).length, 1);
  assert.equal((boundary.match(/\bCOMMIT\s*;/gi) ?? []).length, 1);
  assert.ok(
    boundary.indexOf("to_regclass('storage.buckets')") <
      boundary.indexOf('REVOKE ALL PRIVILEGES ON ALL TABLES'),
    'provider/bucket preflight must precede the first ACL mutation',
  );
  assert.match(
    boundary,
    /public Storage buckets remain/i,
  );
  assert.match(
    boundary,
    /REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA %I FROM anon, authenticated, PUBLIC/i,
  );
  assert.match(boundary, /has_table_privilege\s*\(/i);
  assert.match(boundary, /has_any_column_privilege\s*\(/i);
  assert.match(boundary, /has_sequence_privilege\s*\(/i);
  assert.match(boundary, /has_function_privilege\s*\(/i);
  assert.match(boundary, /has_schema_privilege\s*\(/i);
  assert.match(
    boundary,
    /ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA %I REVOKE ALL PRIVILEGES ON TABLES/i,
  );
  assert.match(
    boundary,
    /DROP POLICY %I ON %I\.%I/i,
  );
  assert.match(
    boundary,
    /unnest\(policy\.roles\)[\s\S]*?pg_has_role\('authenticated', role\.oid, 'USAGE'\)/i,
    'policy removal must include policies granted through inherited roles',
  );
  assert.match(
    boundary,
    /ALTER PUBLICATION %I DROP TABLE %I\.%I/i,
  );
  assert.doesNotMatch(
    boundary,
    /(?:REVOKE|DROP)[^;]*(?:SCHEMA|ON)\s+auth\b/i,
    'the emergency data-plane migration must preserve Supabase Auth',
  );

  assert.ok(
    organization.indexOf('to_regclass') <
      organization.indexOf('CREATE SCHEMA IF NOT EXISTS app_private'),
    'organization divergence and ambiguity checks must precede policy changes',
  );
  assert.match(
    organization,
    /legacy admin-role scope requires owner resolution/i,
  );
  assert.match(
    organization,
    /UPDATE public\.user_roles role_row[\s\S]*?SET organization_id = candidate\.organization_id/i,
  );
  assert.doesNotMatch(
    organization,
    /authority\.organization_id\s+IS\s+NULL\s+OR\s+authority\.organization_id\s*=\s*target\.id/i,
  );
  assert.match(
    organization,
    /authority\.organization_id\s*=\s*target\.id[\s\S]*?membership\.organization_id\s*=\s*target\.id[\s\S]*?membership\.status\s*=\s*'active'/i,
  );
  assert.match(
    organization,
    /CREATE OR REPLACE FUNCTION public\.is_org_admin\(\)[\s\S]*?SELECT false[\s\S]*?REVOKE ALL ON FUNCTION public\.is_org_admin\(\)/i,
  );
});

test('the never-applied R122 repair excludes provider-owned default ACLs', async () => {
  const sql = await readFile(join(migrations, '20260822132000_enforce_postgrest_privilege_boundaries.sql'), 'utf8');
  const block = sql.match(
    /DO \$default_privileges\$[\s\S]*?\$default_privileges\$;/,
  )?.[0];
  assert.ok(block, 'the corrected default-privilege block must exist');
  assert.match(block, /WHERE role\.oid = current_user::regrole/);
  assert.doesNotMatch(block, /SELECT defaults\.defaclrole/);

  const database = new PGlite();
  try {
    await database.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE migration_runner BYPASSRLS;
      CREATE ROLE provider_admin;
      GRANT CREATE, USAGE ON SCHEMA public TO migration_runner;

      SET ROLE provider_admin;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT ON TABLES TO PUBLIC;
      RESET ROLE;

      SET ROLE migration_runner;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT ON TABLES TO anon, authenticated;
    `);
    await database.exec(block);

    const defaults = await database.query(`
      SELECT
        EXISTS (
          SELECT 1
          FROM pg_default_acl default_acl
          JOIN pg_roles owner_role
            ON owner_role.oid = default_acl.defaclrole
          CROSS JOIN LATERAL aclexplode(default_acl.defaclacl) acl
          WHERE owner_role.rolname = 'migration_runner'
            AND acl.grantee IN (
              0::oid,
              'anon'::regrole::oid,
              'authenticated'::regrole::oid
            )
        ) AS runner_browser_default,
        EXISTS (
          SELECT 1
          FROM pg_default_acl default_acl
          JOIN pg_roles owner_role
            ON owner_role.oid = default_acl.defaclrole
          CROSS JOIN LATERAL aclexplode(default_acl.defaclacl) acl
          WHERE owner_role.rolname = 'provider_admin'
            AND acl.grantee = 0::oid
        ) AS provider_default_preserved
    `);
    assert.deepEqual(defaults.rows, [
      { runner_browser_default: false, provider_default_preserved: true },
    ]);

    const mutant = block.replace(
      'WHERE role.oid = current_user::regrole',
      "WHERE role.rolname IN (current_user, 'provider_admin')",
    );
    assert.notEqual(mutant, block, 'provider-owner mutation target must exist');
    await assert.rejects(
      database.exec(mutant),
      (error) => error?.code === '42501',
      'enumerating a provider-owned default ACL must reproduce the hosted denial',
    );
  } finally {
    await database.close();
  }
});

test('server edge paths do not depend on authenticated business-table grants', async () => {
  const functionRoot = resolve(migrations, '..', 'functions');
  const paths = [
    'generate-pdf-report/index.ts',
    'webauthn-register/index.ts',
    'webauthn-verify/index.ts',
  ];

  for (const relativePath of paths) {
    const source = await readFile(join(functionRoot, relativePath), 'utf8');
    assert.match(
      source,
      /import\s*\{\s*resolveCallerTenant\s*\}\s*from\s*["']\.\.\/_shared\/supabase-client\.ts["']/,
      `${relativePath} must use the canonical caller-bound resolver`,
    );
    assert.match(
      source,
      /const\s+serviceClient\s*=[\s\S]*?autoRefreshToken:\s*false[\s\S]*?persistSession:\s*false/i,
      `${relativePath} must create a clean service-role data client`,
    );
    assert.match(
      source,
      /(?:dependencies\.)?resolveCaller(?:Tenant)?\(req\)/,
      `${relativePath} must derive identity and tenant from the request JWT`,
    );
    assert.match(
      source,
      /serviceClient\s*\n?\s*\.from\(/,
      `${relativePath} must keep database reads off the caller-bound client`,
    );
    assert.doesNotMatch(
      source,
      /authClient\s*\n?\s*\.from\(/,
      `${relativePath} reintroduced caller-bound PostgREST data access`,
    );
  }

  const retiredErase = await readFile(
    join(functionRoot, 'gdpr-delete-data/index.ts'),
    'utf8',
  );
  assert.match(retiredErase, /CANONICAL_GDPR_ERASURE_ROUTE/);
  assert.match(retiredErase, /status:\s*410/);
  assert.doesNotMatch(retiredErase, /createClient|\.from\s*\(/);

  const retiredExport = await readFile(
    join(functionRoot, 'gdpr-export-data/index.ts'),
    'utf8',
  );
  assert.match(retiredExport, /CANONICAL_GDPR_EXPORT_ROUTE/);
  assert.match(retiredExport, /status:\s*410/);
  assert.doesNotMatch(retiredExport, /createClient|\.from\s*\(/);
});

async function hostileBoundaryDatabase({ publicBucket = false } = {}) {
  const database = new PGlite();
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE ROLE supabase_auth_admin;
    CREATE ROLE supabase_storage_admin;
    CREATE ROLE legacy_browser_grants;
    GRANT legacy_browser_grants TO authenticated;

    CREATE SCHEMA auth;
    CREATE SCHEMA storage;
    CREATE SCHEMA realtime;
    CREATE SCHEMA graphql_public;

    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE storage.buckets (
      id text PRIMARY KEY,
      public boolean NOT NULL DEFAULT false
    );
    CREATE TABLE storage.objects (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      bucket_id text NOT NULL,
      name text NOT NULL
    );
    CREATE TABLE realtime.messages (id bigint PRIMARY KEY, body text);
    CREATE TABLE graphql_public.catalogue (id bigint PRIMARY KEY);
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      tenant_id uuid,
      status text
    );
    CREATE TABLE public.user_roles (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id uuid NOT NULL,
      tenant_id uuid,
      role text NOT NULL
    );
    CREATE TABLE public.conversation_messages (id bigint PRIMARY KEY, body text);
    CREATE TABLE public.notifications (id bigint PRIMARY KEY, body text);
    CREATE TABLE public.supported_locales (id bigint PRIMARY KEY);

    CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
      LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
    CREATE FUNCTION graphql_public.graphql() RETURNS integer
      LANGUAGE sql STABLE AS 'SELECT 1';

    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.supported_locales ENABLE ROW LEVEL SECURITY;
    ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

    CREATE POLICY profiles_self_assignment ON public.profiles
      FOR ALL TO authenticated USING (true) WITH CHECK (true);
    CREATE POLICY user_roles_self_escalation ON public.user_roles
      FOR ALL TO authenticated USING (true) WITH CHECK (true);
    CREATE POLICY messages_direct_read ON public.conversation_messages
      FOR SELECT TO authenticated USING (true);
    CREATE POLICY notifications_direct_read ON public.notifications
      FOR SELECT TO authenticated USING (true);
    CREATE POLICY catalog_direct_read ON public.supported_locales
      FOR SELECT TO anon USING (true);
    CREATE POLICY storage_general_access ON storage.objects
      FOR ALL TO authenticated USING (true) WITH CHECK (true);
    CREATE POLICY realtime_general_access ON realtime.messages
      FOR ALL TO authenticated USING (true) WITH CHECK (true);

    GRANT USAGE ON SCHEMA public, graphql_public, storage, realtime
      TO anon, authenticated;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
      TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA storage, realtime
      TO authenticated;
    GRANT SELECT ON ALL TABLES IN SCHEMA graphql_public TO anon, authenticated;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public, graphql_public
      TO anon, authenticated;
    GRANT SELECT, UPDATE (tenant_id, status) ON public.profiles
      TO legacy_browser_grants;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public, storage
      TO anon, authenticated, legacy_browser_grants;

    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT SELECT ON TABLES TO anon;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;

    GRANT USAGE ON SCHEMA auth TO supabase_auth_admin;
    GRANT SELECT, INSERT, UPDATE, DELETE ON auth.users TO supabase_auth_admin;
    GRANT USAGE ON SCHEMA storage TO supabase_storage_admin;
    GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA storage
      TO supabase_storage_admin;
    GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA storage
      TO supabase_storage_admin;

    CREATE PUBLICATION supabase_realtime FOR TABLE
      public.conversation_messages,
      public.notifications;

    INSERT INTO storage.buckets (id, public)
    VALUES ('uploads', ${publicBucket ? 'true' : 'false'});
    INSERT INTO auth.users (id)
    VALUES ('11111111-1111-4111-8111-111111111111');
    INSERT INTO public.profiles (id, tenant_id, status)
    VALUES (
      '11111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'active'
    );
    INSERT INTO public.conversation_messages (id, body)
    VALUES (1, 'private message');
    INSERT INTO public.notifications (id, body)
    VALUES (1, 'private notification');
    INSERT INTO public.supported_locales (id) VALUES (1);
  `);
  return database;
}

test('public-bucket preflight aborts before any ACL or publication mutation', async () => {
  const database = await hostileBoundaryDatabase({ publicBucket: true });
  try {
    await assert.rejects(
      database.exec(
        await readFile(join(migrations, boundaryMigration), 'utf8'),
      ),
      /public Storage buckets remain: uploads/,
    );
    await database.exec('ROLLBACK');
    const unchanged = await database.query(`
      SELECT
        has_table_privilege(
          'authenticated', 'public.profiles', 'UPDATE'
        ) AS profile_update,
        count(*)::int AS publication_tables
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
      GROUP BY profile_update
    `);
    assert.deepEqual(unchanged.rows, [
      { profile_update: true, publication_tables: 2 },
    ]);
  } finally {
    await database.close();
  }
});

test('hostile JWT data planes close while Auth and server capability roles survive', async () => {
  const database = await hostileBoundaryDatabase();
  try {
    const migration = await readFile(join(migrations, boundaryMigration), 'utf8');
    await database.exec(migration);

    const boundary = await database.query(`
      SELECT
        has_table_privilege(
          'authenticated', 'public.profiles', 'UPDATE'
        ) AS profile_update,
        has_any_column_privilege(
          'authenticated', 'public.profiles', 'UPDATE'
        ) AS profile_column_update,
        has_table_privilege(
          'authenticated', 'public.user_roles', 'INSERT'
        ) AS role_insert,
        has_table_privilege(
          'authenticated', 'public.conversation_messages', 'SELECT'
        ) AS message_read,
        has_table_privilege(
          'authenticated', 'public.notifications', 'SELECT'
        ) AS notification_read,
        has_table_privilege(
          'anon', 'public.supported_locales', 'SELECT'
        ) AS anonymous_catalogue_read,
        has_table_privilege(
          'authenticated', 'storage.objects', 'INSERT'
        ) AS provider_storage_acl,
        has_table_privilege(
          'authenticated', 'realtime.messages', 'SELECT'
        ) AS provider_realtime_acl,
        has_function_privilege(
          'authenticated', 'graphql_public.graphql()', 'EXECUTE'
        ) AS provider_graphql_acl,
        has_table_privilege(
          'service_role', 'public.profiles', 'UPDATE'
        ) AS backend_profile_update,
        has_table_privilege(
          'supabase_auth_admin', 'auth.users', 'SELECT'
        ) AS auth_provider_read,
        has_table_privilege(
          'supabase_storage_admin', 'storage.objects', 'INSERT'
        ) AS signed_storage_service_insert
    `);
    assert.deepEqual(boundary.rows, [
      {
        profile_update: false,
        profile_column_update: false,
        role_insert: false,
        message_read: false,
        notification_read: false,
        anonymous_catalogue_read: false,
        provider_storage_acl: true,
        provider_realtime_acl: true,
        provider_graphql_acl: true,
        backend_profile_update: true,
        auth_provider_read: true,
        signed_storage_service_insert: true,
      },
    ]);

    const residual = await database.query(`
      SELECT
        (
          SELECT count(*)::int
          FROM pg_policies policy
          WHERE policy.schemaname = ANY (ARRAY[
              'public', 'graphql_public', 'storage', 'realtime', 'app_private'
            ])
            AND policy.roles && ARRAY['public', 'anon', 'authenticated']::name[]
        ) AS browser_policies,
        (
          SELECT count(*)::int
          FROM pg_publication_tables publication
          WHERE publication.pubname = 'supabase_realtime'
        ) AS publication_tables,
        (
          SELECT count(*)::int
          FROM storage.buckets bucket
          WHERE bucket.public
        ) AS public_buckets
    `);
    assert.deepEqual(residual.rows, [
      { browser_policies: 0, publication_tables: 0, public_buckets: 0 },
    ]);

    await database.exec('SET ROLE authenticated');
    await assert.rejects(
      database.exec(`
        UPDATE public.profiles
        SET tenant_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
        WHERE id = '11111111-1111-4111-8111-111111111111'
      `),
      (error) => error?.code === '42501',
    );
    await database.exec('RESET ROLE');
    await database.exec('SET ROLE authenticated');
    await assert.rejects(
      database.exec(`
        INSERT INTO storage.objects (bucket_id, name)
        VALUES ('uploads', 'client-chosen-path')
      `),
      (error) => error?.code === '42501',
    );
    await database.exec('RESET ROLE');
    await database.exec('SET ROLE authenticated');
    await assert.rejects(
      database.exec(`
        INSERT INTO public.user_roles (user_id, tenant_id, role)
        VALUES (
          '11111111-1111-4111-8111-111111111111',
          'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          'platform_admin'
        )
      `),
      (error) => error?.code === '42501',
    );
    await database.exec('RESET ROLE');

    await database.exec(`
      CREATE TABLE public.after_boundary_table (id integer);
      CREATE FUNCTION public.after_boundary_rpc() RETURNS integer
        LANGUAGE sql AS 'SELECT 1';
    `);
    const defaults = await database.query(`
      SELECT
        has_table_privilege(
          'anon', 'public.after_boundary_table', 'SELECT'
        ) AS anon_table,
        has_table_privilege(
          'authenticated', 'public.after_boundary_table', 'SELECT'
        ) AS authenticated_table,
        has_function_privilege(
          'anon', 'public.after_boundary_rpc()', 'EXECUTE'
        ) AS anon_rpc,
        has_function_privilege(
          'authenticated', 'public.after_boundary_rpc()', 'EXECUTE'
        ) AS authenticated_rpc
    `);
    assert.deepEqual(defaults.rows, [
      {
        anon_table: false,
        authenticated_table: false,
        anon_rpc: false,
        authenticated_rpc: false,
      },
    ]);
  } finally {
    await database.close();
  }
});

test('effective postconditions kill ACL, policy, publication and bucket mutants', async () => {
  const migration = await readFile(join(migrations, boundaryMigration), 'utf8');
  const mutations = [
    [
      'table revoke',
      migration.replace(
        "'REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA %I FROM anon, authenticated, PUBLIC'",
        "'REVOKE TRIGGER ON ALL TABLES IN SCHEMA %I FROM anon, authenticated, PUBLIC'",
      ),
      {},
    ],
    [
      'policy removal',
      migration.replace(
        /DO \$drop_browser_policies\$[\s\S]*?\$drop_browser_policies\$;/,
        '',
      ),
      {},
    ],
    [
      'publication removal',
      migration.replace(
        /DO \$remove_realtime_publications\$[\s\S]*?\$remove_realtime_publications\$;/,
        '',
      ),
      {},
    ],
    [
      'bucket preflight',
      migration.replace('WHERE bucket.public IS TRUE;', 'WHERE false;'),
      { publicBucket: true },
    ],
  ];

  for (const [label, mutant, fixture] of mutations) {
    assert.notEqual(mutant, migration, `${label} mutation target must exist`);
    const database = await hostileBoundaryDatabase(fixture);
    try {
      await assert.rejects(
        database.exec(mutant),
        /Supabase boundary postcondition/,
        `${label} mutant must fail closed`,
      );
      await database.exec('ROLLBACK');
    } finally {
      await database.close();
    }
  }
});

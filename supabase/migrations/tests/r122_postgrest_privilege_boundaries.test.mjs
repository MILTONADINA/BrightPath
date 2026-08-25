import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const boundaryMigration =
  '20260822132000_enforce_postgrest_privilege_boundaries.sql';
const organizationMigration =
  '20260822010000_r122_org_scope_and_grade_release_claims.sql';

const AUTHENTICATED_GRANTS = new Map([
  ['conversation_messages', new Set(['SELECT'])],
  ['notifications', new Set(['SELECT'])],
]);

const ANON_SELECT_TABLES = new Set([
  'currency_rates',
  'department_presets',
  'plan_definitions',
  'plan_entitlements',
  'plan_features',
  'plan_templates',
  'pricing_tiers',
  'subscription_addons',
  'subscription_plans',
  'supported_locales',
]);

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

function assertSameSet(actual, expected, message) {
  assert.deepEqual([...actual].sort(), [...expected].sort(), message);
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
      /\bGRANT\s+EXECUTE\s+ON(?:\s+ALL)?\s+(?:FUNCTIONS?|ROUTINES?|PROCEDURES?)\s+(?:IN\s+SCHEMA\s+)?public\b[^;]*\bTO\s+"?(?:anon|authenticated|PUBLIC)"?\b/i,
      `${fileName} must not expose a public RPC to a browser role`,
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
    /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\s+FROM\s+anon\s*,\s*authenticated\s*,\s*PUBLIC/i,
    'the boundary must neutralize all historical table grants itself',
  );
  assert.match(
    boundarySql,
    /REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+ALL\s+SEQUENCES\s+IN\s+SCHEMA\s+public\s+FROM\s+anon\s*,\s*authenticated\s*,\s*PUBLIC/i,
  );
  assert.match(
    boundarySql,
    /REVOKE\s+EXECUTE\s+ON\s+ALL\s+ROUTINES\s+IN\s+SCHEMA\s+public\s+FROM\s+anon\s*,\s*authenticated\s*,\s*PUBLIC/i,
  );
  assert.match(
    boundarySql,
    /ALTER\s+DEFAULT\s+PRIVILEGES\s+FOR\s+ROLE\s+%I\s+IN\s+SCHEMA\s+public\s+REVOKE\s+ALL\s+PRIVILEGES\s+ON\s+TABLES/i,
    'default ACL repair must target each actual object owner',
  );
  assert.ok(grants.length > 0, 'the corrective auth grants must be observed');
  for (const grant of grants) {
    if (grant.role === 'service_role') continue;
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
      assertSameSet(
        grant.privileges,
        allowed,
        `${grant.fileName} broadens authenticated privileges on ${grant.table}`,
      );
    } else if (grant.role === 'anon') {
      assert.ok(
        ANON_SELECT_TABLES.has(grant.table),
        `${grant.fileName} grants anon access to non-public table ${grant.table}`,
      );
      assertSameSet(
        grant.privileges,
        new Set(['SELECT']),
        `${grant.fileName} grants anon a mutation privilege on ${grant.table}`,
      );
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

test('corrective migration restores only approved realtime flows', async () => {
  const sql = await readFile(join(migrations, boundaryMigration), 'utf8');
  for (const table of AUTHENTICATED_GRANTS.keys()) {
    assert.match(sql, new RegExp(`public\\.${table}`, 'i'));
  }
  assert.doesNotMatch(
    sql,
    /GRANT\s+(?:SELECT|INSERT)[^;]*public\.user_consents[^;]*TO authenticated/i,
  );
  assert.match(
    sql,
    /conv_messages_select[\s\S]*?app_private\.is_active_conversation_participant\(conversation_id\)/i,
  );
  assert.match(
    sql,
    /notifications_select[\s\S]*?recipient_id\s*=\s*\(SELECT auth\.uid\(\)\)/i,
  );
  assert.doesNotMatch(
    sql,
    /GRANT\s+(?:INSERT|UPDATE|DELETE)[^;]*ON(?:\s+TABLE)?\s+public\.(?:audit_logs|departments|profiles|user_security_preferences)[^;]*TO authenticated/i,
  );
});

test('the replacement pair encodes every owner precondition before cutover', async () => {
  const boundary = stripComments(
    await readFile(join(migrations, boundaryMigration), 'utf8'),
  );
  const organization = stripComments(
    await readFile(join(migrations, organizationMigration), 'utf8'),
  );

  assert.equal((boundary.match(/\bBEGIN\s*;/gi) ?? []).length, 1);
  assert.equal((boundary.match(/\bCOMMIT\s*;/gi) ?? []).length, 1);
  assert.ok(
    boundary.indexOf('to_regclass') <
      boundary.indexOf('REVOKE ALL PRIVILEGES ON ALL TABLES'),
    'to_regclass preflight must precede the first table ACL mutation',
  );
  assert.match(boundary, /CREATE SCHEMA IF NOT EXISTS app_private/i);
  assert.doesNotMatch(boundary, /current_user_tenant_id/i);
  assert.match(
    boundary,
    /conv_messages_select[\s\S]*?app_private\.is_active_conversation_participant\(conversation_id\)/i,
  );
  assert.match(
    boundary,
    /REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA public[\s\S]*?FROM anon, authenticated, PUBLIC/i,
  );
  assert.match(boundary, /has_table_privilege\s*\(/i);
  assert.match(boundary, /has_any_column_privilege\s*\(/i);
  assert.match(boundary, /has_sequence_privilege\s*\(/i);
  assert.match(boundary, /has_function_privilege\s*\(/i);
  assert.match(
    boundary,
    /ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL PRIVILEGES ON TABLES/i,
  );
  assert.match(boundary, /relation\.relrowsecurity/i);
  assert.match(
    boundary,
    /REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public[\s\S]*?GRANT SELECT ON TABLE[\s\S]*?public\.supported_locales[\s\S]*?TO anon/i,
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

test('to_regclass preflight aborts before the historical ACL can be partially revoked', async () => {
  const database = new PGlite();
  try {
    await database.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      CREATE TABLE public.departments (id integer);
      GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments
        TO authenticated;
    `);
    await assert.rejects(
      database.exec(
        await readFile(join(migrations, boundaryMigration), 'utf8'),
      ),
      /PostgREST boundary preflight: missing public\.profiles/,
    );
    await database.exec('ROLLBACK');
    const acl = await database.query(`
      SELECT
        has_table_privilege(
          'authenticated', 'public.departments', 'SELECT'
        ) AS still_readable,
        to_regnamespace('app_private') IS NULL AS no_private_schema
    `);
    assert.deepEqual(acl.rows, [
      { still_readable: true, no_private_schema: true },
    ]);
  } finally {
    await database.close();
  }
});

test('database ACL and RLS keep consent and business writes behind NestJS', async () => {
  const database = new PGlite();
  try {
    await database.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      CREATE ROLE legacy_browser_grants;
      GRANT legacy_browser_grants TO authenticated;
      CREATE SCHEMA auth;
      GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;

      CREATE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE
      AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
      LANGUAGE sql STABLE
      AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.tenant_id', true), '')::uuid
      $$;
      CREATE PROCEDURE public.historical_public_procedure()
      LANGUAGE sql
      AS 'SELECT 1';
      REVOKE EXECUTE ON FUNCTION public.get_user_tenant_id()
        FROM anon, authenticated, PUBLIC;

      CREATE TABLE analytics_monthly_metrics (id integer);
      CREATE TABLE permissions (id integer);
      CREATE TABLE platform_payment_settings (id integer);
      CREATE TABLE platform_settings (id integer);
      CREATE TABLE role_permissions (id integer);
      CREATE TABLE system_notifications (id integer);
      CREATE TABLE audit_logs (id integer);
      CREATE TABLE departments (id integer);
      CREATE TABLE plan_instances (id integer);
      CREATE TABLE payment_installments (id integer);
      CREATE TABLE profiles (id uuid PRIMARY KEY, tenant_id uuid);
      CREATE TABLE conversation_participants (
        conversation_id uuid NOT NULL,
        user_id uuid NOT NULL,
        left_at timestamptz,
        PRIMARY KEY (conversation_id, user_id)
      );
      CREATE TABLE conversation_messages (
        id integer PRIMARY KEY,
        conversation_id uuid NOT NULL,
        body text NOT NULL
      );
      CREATE TABLE notifications (
        id integer PRIMARY KEY,
        recipient_id uuid NOT NULL,
        body text NOT NULL
      );
      CREATE TABLE user_consents (
        id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id uuid NOT NULL,
        tenant_id uuid,
        purpose text NOT NULL,
        version text NOT NULL
      );
      CREATE TABLE gdpr_requests (
        id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id uuid NOT NULL,
        tenant_id uuid,
        request_type text NOT NULL DEFAULT 'delete',
        status text NOT NULL DEFAULT 'pending'
      );
      CREATE TABLE webauthn_challenges (
        user_id uuid NOT NULL,
        type text NOT NULL,
        PRIMARY KEY (user_id, type)
      );
      CREATE TABLE webauthn_credentials (
        id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id uuid NOT NULL,
        tenant_id uuid
      );
      CREATE TABLE currency_rates (id integer PRIMARY KEY);
      CREATE TABLE department_presets (id integer PRIMARY KEY);
      CREATE TABLE plan_definitions (id integer PRIMARY KEY);
      CREATE TABLE plan_entitlements (id integer PRIMARY KEY);
      CREATE TABLE plan_features (id integer PRIMARY KEY);
      CREATE TABLE plan_templates (id integer PRIMARY KEY);
      CREATE TABLE pricing_tiers (id integer PRIMARY KEY);
      CREATE TABLE subscription_addons (id integer PRIMARY KEY);
      CREATE TABLE subscription_plans (id integer PRIMARY KEY);
      CREATE TABLE supported_locales (id integer PRIMARY KEY);

      ALTER TABLE analytics_monthly_metrics ENABLE ROW LEVEL SECURITY;
      ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
      ALTER TABLE platform_payment_settings ENABLE ROW LEVEL SECURITY;
      ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
      ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
      ALTER TABLE system_notifications ENABLE ROW LEVEL SECURITY;
      ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
      ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
      ALTER TABLE plan_instances ENABLE ROW LEVEL SECURITY;
      ALTER TABLE payment_installments ENABLE ROW LEVEL SECURITY;
      ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;
      ALTER TABLE conversation_messages ENABLE ROW LEVEL SECURITY;
      ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
      ALTER TABLE user_consents ENABLE ROW LEVEL SECURITY;
      ALTER TABLE gdpr_requests ENABLE ROW LEVEL SECURITY;
      ALTER TABLE webauthn_challenges ENABLE ROW LEVEL SECURITY;
      ALTER TABLE webauthn_credentials ENABLE ROW LEVEL SECURITY;
      ALTER TABLE currency_rates ENABLE ROW LEVEL SECURITY;
      ALTER TABLE department_presets ENABLE ROW LEVEL SECURITY;
      ALTER TABLE plan_definitions ENABLE ROW LEVEL SECURITY;
      ALTER TABLE plan_entitlements ENABLE ROW LEVEL SECURITY;
      ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;
      ALTER TABLE plan_templates ENABLE ROW LEVEL SECURITY;
      ALTER TABLE pricing_tiers ENABLE ROW LEVEL SECURITY;
      ALTER TABLE subscription_addons ENABLE ROW LEVEL SECURITY;
      ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
      ALTER TABLE supported_locales ENABLE ROW LEVEL SECURITY;

      CREATE POLICY analytics_monthly_metrics_read
        ON analytics_monthly_metrics FOR SELECT USING (true);
      CREATE POLICY permissions_read
        ON permissions FOR SELECT USING (true);
      CREATE POLICY platform_payment_settings_read
        ON platform_payment_settings FOR SELECT USING (true);
      CREATE POLICY platform_settings_read
        ON platform_settings FOR SELECT USING (true);
      CREATE POLICY role_permissions_read
        ON role_permissions FOR SELECT USING (true);
      CREATE POLICY system_notifications_read
        ON system_notifications FOR SELECT USING (true);
      CREATE POLICY audit_logs_insert
        ON audit_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
      CREATE POLICY departments_tenant_iso
        ON departments FOR ALL USING (true) WITH CHECK (true);
      CREATE POLICY plan_instances_tenant_iso
        ON plan_instances FOR ALL USING (true) WITH CHECK (true);
      CREATE POLICY payment_installments_tenant_iso
        ON payment_installments FOR ALL USING (true) WITH CHECK (true);
      CREATE POLICY conv_messages_select
        ON conversation_messages FOR SELECT USING (true);
      CREATE POLICY conversation_messages_shadow_read
        ON conversation_messages FOR SELECT TO authenticated USING (true);
      CREATE POLICY notifications_select
        ON notifications FOR SELECT USING (true);
      CREATE POLICY notifications_shadow_read
        ON notifications FOR SELECT TO authenticated USING (true);
      CREATE POLICY currency_rates_public_read
        ON currency_rates FOR SELECT TO anon USING (true);
      CREATE POLICY department_presets_public_read
        ON department_presets FOR SELECT TO anon USING (true);
      CREATE POLICY plan_definitions_public_read
        ON plan_definitions FOR SELECT TO anon USING (true);
      CREATE POLICY plan_entitlements_public_read
        ON plan_entitlements FOR SELECT TO anon USING (true);
      CREATE POLICY plan_features_public_read
        ON plan_features FOR SELECT TO anon USING (true);
      CREATE POLICY plan_templates_public_read
        ON plan_templates FOR SELECT TO anon USING (true);
      CREATE POLICY pricing_tiers_public_read
        ON pricing_tiers FOR SELECT TO anon USING (true);
      CREATE POLICY subscription_addons_public_read
        ON subscription_addons FOR SELECT TO anon USING (true);
      CREATE POLICY subscription_plans_public_read
        ON subscription_plans FOR SELECT TO anon USING (true);
      CREATE POLICY supported_locales_public_read
        ON supported_locales FOR SELECT TO anon USING (true);
      CREATE POLICY supported_locales_shadow_public_read
        ON supported_locales FOR SELECT TO public USING (true);

      GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
        TO authenticated;
      GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public
        TO anon, authenticated;
      GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public
        TO anon, authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
        TO legacy_browser_grants;
      GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public
        TO legacy_browser_grants;
      GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public
        TO legacy_browser_grants;

      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT ON TABLES TO anon;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES
        TO legacy_browser_grants;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT USAGE, SELECT ON SEQUENCES TO legacy_browser_grants;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT EXECUTE ON FUNCTIONS TO legacy_browser_grants;

      INSERT INTO profiles (id, tenant_id)
      VALUES (
        '11111111-1111-4111-8111-111111111111',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      );
      INSERT INTO conversation_participants
        (conversation_id, user_id, left_at)
      VALUES
        (
          'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          '11111111-1111-4111-8111-111111111111',
          NULL
        ),
        (
          'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          '22222222-2222-4222-8222-222222222222',
          NULL
        );
      INSERT INTO conversation_messages (id, conversation_id, body) VALUES
        (1, 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'own conversation'),
        (2, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'other conversation');
      INSERT INTO notifications (id, recipient_id, body) VALUES
        (1, '11111111-1111-4111-8111-111111111111', 'own notification'),
        (2, '22222222-2222-4222-8222-222222222222', 'other notification');
    `);

    await database.exec(
      await readFile(join(migrations, boundaryMigration), 'utf8'),
    );

    for (const table of [
      'analytics_monthly_metrics',
      'permissions',
      'platform_payment_settings',
      'platform_settings',
      'role_permissions',
      'system_notifications',
    ]) {
      const acl = await database.query(`
        SELECT
          has_table_privilege('anon', 'public.${table}', 'SELECT') AS anon_read,
          has_table_privilege(
            'authenticated', 'public.${table}', 'SELECT'
          ) AS authenticated_read
      `);
      assert.deepEqual(acl.rows[0], {
        anon_read: false,
        authenticated_read: false,
      });
    }

    const boundary = await database.query(`
      SELECT
        has_table_privilege(
          'authenticated', 'public.user_consents', 'INSERT'
        ) AS consent_insert,
        has_table_privilege(
          'authenticated', 'public.user_consents', 'UPDATE'
        ) AS consent_update,
        has_table_privilege(
          'authenticated', 'public.audit_logs', 'INSERT'
        ) AS audit_insert,
        has_table_privilege(
          'authenticated', 'public.departments', 'INSERT'
        ) AS department_insert,
        has_table_privilege(
          'authenticated', 'public.departments', 'SELECT'
        ) AS department_select,
        has_table_privilege(
          'anon', 'public.departments', 'SELECT'
        ) AS anon_department_select,
        has_table_privilege(
          'authenticated', 'public.plan_instances', 'UPDATE'
        ) AS plan_update,
        has_table_privilege(
          'anon', 'public.supported_locales', 'SELECT'
        ) AS anon_locale_select,
        has_table_privilege(
          'authenticated', 'public.conversation_messages', 'SELECT'
        ) AS realtime_message_select,
        has_table_privilege(
          'authenticated', 'public.notifications', 'SELECT'
        ) AS realtime_notification_select,
        has_table_privilege(
          'authenticated', 'public.conversation_participants', 'SELECT'
        ) AS participant_select,
        has_function_privilege(
          'authenticated', 'public.get_user_tenant_id()', 'EXECUTE'
        ) AS public_helper_execute,
        has_table_privilege(
          'legacy_browser_grants', 'public.departments', 'SELECT'
        ) AS inherited_source_select
    `);
    assert.deepEqual(boundary.rows[0], {
      consent_insert: false,
      consent_update: false,
      audit_insert: false,
      department_insert: false,
      department_select: false,
      anon_department_select: false,
      plan_update: false,
      anon_locale_select: true,
      realtime_message_select: true,
      realtime_notification_select: true,
      participant_select: false,
      public_helper_execute: false,
      inherited_source_select: false,
    });

    const sequences = await database.query(`
      SELECT count(*)::int AS exposed
      FROM pg_class sequence
      JOIN pg_namespace namespace ON namespace.oid = sequence.relnamespace
      WHERE namespace.nspname = 'public'
        AND sequence.relkind = 'S'
        AND (
          has_sequence_privilege('anon', sequence.oid, 'USAGE')
          OR has_sequence_privilege('authenticated', sequence.oid, 'USAGE')
          OR has_sequence_privilege('anon', sequence.oid, 'SELECT')
          OR has_sequence_privilege('authenticated', sequence.oid, 'SELECT')
        )
    `);
    assert.deepEqual(sequences.rows, [{ exposed: 0 }]);

    const owner = '11111111-1111-4111-8111-111111111111';
    await database.exec(`
      SET ROLE authenticated;
      SELECT set_config('request.jwt.claim.sub', '${owner}', false);
    `);
    const realtimeRows = await database.query(`
      SELECT
        (SELECT array_agg(id ORDER BY id) FROM conversation_messages) AS message_ids,
        (SELECT array_agg(id ORDER BY id) FROM notifications) AS notification_ids
    `);
    assert.deepEqual(realtimeRows.rows, [
      { message_ids: [1], notification_ids: [1] },
    ]);
    await assert.rejects(
      database.exec(`
        INSERT INTO user_consents (user_id, tenant_id, purpose, version)
        VALUES ('${owner}', NULL, 'privacy_policy', '2026-08-22')
      `),
      (error) => error?.code === '42501',
    );
    await assert.rejects(
      database.exec('INSERT INTO audit_logs (id) VALUES (1)'),
      (error) => error?.code === '42501',
    );
    await database.exec('RESET ROLE');

    await database.exec(`
      INSERT INTO supported_locales (id) VALUES (1);
      SET ROLE anon;
      SELECT * FROM supported_locales;
      RESET ROLE;

      CREATE TABLE public.after_boundary_table (id integer);
      CREATE FUNCTION public.after_boundary_rpc() RETURNS integer
        LANGUAGE sql AS 'SELECT 1';
      CREATE PROCEDURE public.after_boundary_procedure()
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
        ) AS authenticated_rpc,
        has_function_privilege(
          'anon', 'public.after_boundary_procedure()', 'EXECUTE'
        ) AS anon_procedure,
        has_function_privilege(
          'authenticated', 'public.after_boundary_procedure()', 'EXECUTE'
        ) AS authenticated_procedure
    `);
    assert.deepEqual(defaults.rows[0], {
      anon_table: false,
      authenticated_table: false,
      anon_rpc: false,
      authenticated_rpc: false,
      anon_procedure: false,
      authenticated_procedure: false,
    });
  } finally {
    await database.close();
  }
});

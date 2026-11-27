import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Feature 76 FR-011 (BP-BLUEPRINT-0462-001), migration step 2 contract
 * (spec lines 218 and 274): `webhook_signing_keys` is the only place a signing
 * secret may live, so
 * `20261123120000_76_webhook_secret_contract.sql` installs BEFORE INSERT OR
 * UPDATE triggers that refuse a `secret` key anywhere in a webhook settings
 * JSON document on the three settings stores (`tenant_admin_settings`,
 * `system_settings`, `tenant_settings`).
 *
 * This is the host half: it applies the checked-in baseline, the
 * `tenant_admin_settings` migration and the contract migration unmodified to an
 * in-process PostgreSQL (PGlite) and drives the real triggers. The canonical
 * backend receipt mounts only backend/ (INV-VERIFY-010), so reading
 * supabase/migrations belongs in a *.repo-contract.test.ts run by gate [84]
 * (INV-VERIFY-097). The text half (the migration moves no data) stays in
 * webhook-secret-migration.FR-011.spec.ts.
 *
 * PGlite runs in a child process because jest cannot load it
 * (see fr-011-pglite-runner.mjs).
 */

const REPO_ROOT = join(__dirname, '../../..');
// The baseline is 395 tables; it boots and applies once per run.
jest.setTimeout(300_000);

const MIGRATIONS = join(REPO_ROOT, 'supabase/migrations');
const BACKEND = join(__dirname, '../..');
const RUNNER = join(__dirname, 'fr-011-pglite-runner.mjs');

const FILES = [
  '20260117000000_baseline.sql',
  '20260611043622_tenant_admin_settings.sql',
  '20261123120000_76_webhook_secret_contract.sql',
];

const TENANT = '10000000-0000-4000-8000-000000000001';
const MESSAGE = 'webhook settings must not store a plaintext secret';

/** The baseline references Supabase's auth schema and the platform tenant
 *  helpers; only those pre-existing dependencies are stubs. Every store and
 *  every trigger under test is created by the checked-in migrations. */
const PREREQUISITES = `
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid LANGUAGE sql STABLE
  AS $fn$ SELECT NULL::uuid $fn$;
CREATE FUNCTION public.is_platform_admin() RETURNS boolean LANGUAGE sql STABLE
  AS $fn$ SELECT false $fn$;
`;

const TENANT_ROW = `
INSERT INTO public.tenants (id, name, type, slug, country_code)
 VALUES ('${TENANT}', 'Webhook Tenant', 'school', 'webhook-tenant', 'KE');
`;

const id = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const json = (value: unknown): string =>
  `'${JSON.stringify(value).replace(/'/g, "''")}'::jsonb`;

const WEBHOOK = [
  {
    url: 'https://hooks.example.org/attendance',
    events: ['attendance.marked'],
  },
];
const WITH_SECRET = [
  {
    url: 'https://hooks.example.org/attendance',
    secret: 'whsec-test-plaintext',
    events: ['attendance.marked'],
  },
];
const DEEP_SECRET = {
  endpoints: [
    {
      url: 'https://hooks.example.org/attendance',
      signing: { secret: 'whsec-test-plaintext' },
    },
  ],
};

type Step = { sql: string };
type Result = { rows?: Array<Record<string, unknown>>; error?: string };

/** One settings store plus the exact statements that exercise its trigger. */
type Store = {
  table: string;
  labelColumn: string;
  valueColumn: string;
  insert: (value: string) => string;
  update: (value: string) => string;
  insertNonWebhook: (value: string) => string;
  select: string;
};

const STORES: ReadonlyArray<Store> = [
  {
    table: 'tenant_admin_settings',
    labelColumn: 'key',
    valueColumn: 'value',
    insert: (value) => {
      return `INSERT INTO public.tenant_admin_settings (id, tenant_id, key, value)
      VALUES ('${id(1)}', '${TENANT}', 'webhooks', ${value})`;
    },
    update: (value) =>
      `UPDATE public.tenant_admin_settings SET value = ${value} WHERE id = '${id(1)}'`,
    insertNonWebhook: (value) => {
      return `INSERT INTO public.tenant_admin_settings (id, tenant_id, key, value)
      VALUES ('${id(2)}', '${TENANT}', 'backup_retention', ${value})`;
    },
    select: `SELECT key, value FROM public.tenant_admin_settings ORDER BY key`,
  },
  {
    table: 'system_settings',
    labelColumn: 'key',
    valueColumn: 'value',
    insert: (value) => {
      return `INSERT INTO public.system_settings (id, category, key, value)
      VALUES ('${id(3)}', 'platform_json', 'webhooks', ${value})`;
    },
    update: (value) =>
      `UPDATE public.system_settings SET value = ${value} WHERE id = '${id(3)}'`,
    insertNonWebhook: (value) => {
      return `INSERT INTO public.system_settings (id, category, key, value)
      VALUES ('${id(4)}', 'platform_json', 'backup_retention', ${value})`;
    },
    select: `SELECT key, value FROM public.system_settings ORDER BY key`,
  },
  {
    table: 'tenant_settings',
    labelColumn: 'setting_category',
    valueColumn: 'settings',
    insert: (value) => {
      return `INSERT INTO public.tenant_settings (id, tenant_id, setting_category, settings)
      VALUES ('${id(5)}', '${TENANT}', 'webhooks', ${value})`;
    },
    update: (value) =>
      `UPDATE public.tenant_settings SET settings = ${value} WHERE id = '${id(5)}'`,
    insertNonWebhook: (value) => {
      return `INSERT INTO public.tenant_settings (id, tenant_id, setting_category, settings)
      VALUES ('${id(6)}', '${TENANT}', 'branding', ${value})`;
    },
    select: `SELECT setting_category, settings FROM public.tenant_settings ORDER BY setting_category`,
  },
];

function database(steps: Step[]): Result[] {
  return JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      input: JSON.stringify(steps),
      cwd: BACKEND,
    }).toString(),
  ) as Result[];
}

function refusal(result: Result | undefined): string {
  return result?.error ?? '';
}

describe('feature 76 FR-011 the checked-in contract trigger refuses a plaintext settings secret', () => {
  it('FR-011 BP-BLUEPRINT-0462-001 migration contract executed: INSERT and UPDATE of a webhook settings value carrying a secret are refused on tenant_admin_settings, system_settings and tenant_settings, while the same value without secret and a non-webhook key are accepted', () => {
    const setup: Step[] = [
      { sql: PREREQUISITES },
      ...FILES.map((file) => ({
        sql: readFileSync(join(MIGRATIONS, file), 'utf8'),
      })),
      { sql: TENANT_ROW },
    ];
    const steps: Step[] = [...setup];

    for (const store of STORES) {
      // A webhook settings entry with a plaintext secret is refused...
      steps.push({ sql: store.insert(json(WITH_SECRET)) });
      // ...including one nested below the entry's top level...
      steps.push({ sql: store.insert(json(DEEP_SECRET)) });
      // ...while the same webhook configuration without a secret is stored.
      steps.push({ sql: store.insert(json(WEBHOOK)) });
      // An UPDATE cannot reintroduce a secret...
      steps.push({ sql: store.update(json(WITH_SECRET)) });
      // ...and an UPDATE without a secret is still allowed.
      steps.push({ sql: store.update(json(WEBHOOK)) });
      // A non-webhook settings key keeps its own shape, secret included.
      steps.push({
        sql: store.insertNonWebhook(json({ secret: 'not-a-webhook-secret' })),
      });
      steps.push({ sql: store.select });
    }

    const out = database(steps);
    const setupFailures = setup
      .map((step, index) =>
        out[index]?.error ? `${index}: ${String(out[index].error)}` : null,
      )
      .filter(Boolean);
    expect(setupFailures).toEqual([]);

    let cursor = setup.length;
    for (const store of STORES) {
      expect({
        table: store.table,
        insert: refusal(out[cursor]),
      }).toMatchObject({
        table: store.table,
        insert: expect.stringContaining(MESSAGE),
      });
      expect({
        table: store.table,
        nestedInsert: refusal(out[cursor + 1]),
      }).toMatchObject({
        table: store.table,
        nestedInsert: expect.stringContaining(MESSAGE),
      });
      // The same configuration without a secret is accepted.
      expect({
        table: store.table,
        acceptedInsert: refusal(out[cursor + 2]),
      }).toEqual({ table: store.table, acceptedInsert: '' });
      expect({
        table: store.table,
        update: refusal(out[cursor + 3]),
      }).toMatchObject({
        table: store.table,
        update: expect.stringContaining(MESSAGE),
      });
      expect({
        table: store.table,
        acceptedUpdate: refusal(out[cursor + 4]),
      }).toEqual({ table: store.table, acceptedUpdate: '' });
      expect({
        table: store.table,
        nonWebhook: refusal(out[cursor + 5]),
      }).toEqual({ table: store.table, nonWebhook: '' });
      // The refused writes left the accepted value intact, and the non-webhook
      // key still stores its own `secret` untouched.
      expect(out[cursor + 6]?.rows).toEqual([
        {
          [store.labelColumn]:
            store.table === 'tenant_settings' ? 'branding' : 'backup_retention',
          [store.valueColumn]: { secret: 'not-a-webhook-secret' },
        },
        {
          [store.labelColumn]: 'webhooks',
          [store.valueColumn]: WEBHOOK,
        },
      ]);
      cursor += 7;
    }
  });
});

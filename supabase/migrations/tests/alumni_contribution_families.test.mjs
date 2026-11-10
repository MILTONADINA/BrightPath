import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// Behaviour proof for features/feature-44-alumni-contribution-model.md
// (FR-002, FR-003, FR-007, FR-009, US-44.2, US-44.4). Applies the real
// migration to in-process PGlite with stub parent tables.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationFile = join(
  thisDirectory,
  '..',
  '20261110090613_alumni_contribution_families.sql',
);

const TENANT = '10000000-0000-0000-0000-000000000044';
const ALUMNUS = '20000000-0000-0000-0000-000000000044';
const LEGACY = '30000000-0000-0000-0000-000000000044';
const SETTLEMENT = '40000000-0000-0000-0000-000000000044';
const AGGREGATE = '50000000-0000-0000-0000-000000000044';

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase({ withMigration }) {
  const database = new PGlite();
  openDatabases.push(database);
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (id uuid PRIMARY KEY);
    CREATE TABLE alumni (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
    CREATE TABLE alumni_contributions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenants(id),
      alumni_id uuid NOT NULL REFERENCES alumni(id),
      contribution_type varchar(50) NOT NULL,
      amount numeric(12, 2),
      currency varchar(3),
      status varchar(50) DEFAULT 'received',
      tax_deductible boolean DEFAULT false,
      tax_receipt_issued boolean DEFAULT false,
      receipt_issued boolean DEFAULT false,
      receipt_number varchar(100)
    );
    CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
      LANGUAGE sql AS 'SELECT NULL::uuid';
    CREATE FUNCTION public.is_platform_admin() RETURNS boolean
      LANGUAGE sql AS 'SELECT false';
    INSERT INTO tenants (id) VALUES ('${TENANT}');
    INSERT INTO organizations (id) VALUES ('${AGGREGATE}');
    INSERT INTO alumni (id, tenant_id) VALUES ('${ALUMNUS}', '${TENANT}');
    INSERT INTO alumni_contributions (id, tenant_id, alumni_id, contribution_type, amount, currency, status, tax_deductible, tax_receipt_issued, receipt_issued, receipt_number)
      VALUES ('${LEGACY}', '${TENANT}', '${ALUMNUS}', 'financial', 5000.00, 'KES', 'received', true, true, true, 'R-1');
  `);
  if (withMigration) {
    await database.exec(await readFile(migrationFile, 'utf8'));
  }
  return database;
}

async function insertFamily(database, refs) {
  return database.query(
    `INSERT INTO alumni_contribution_families
       (tenant_id, alumni_id, family, state, finance_settlement_id, in_kind_aggregate_id, engagement_aggregate_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      TENANT,
      ALUMNUS,
      refs.family,
      refs.state,
      refs.finance ?? null,
      refs.in_kind ?? null,
      refs.engagement ?? null,
    ],
  );
}

test('US-44.2 database CHECK refuses two family references even without the service layer', async () => {
  const database = await setupDatabase({ withMigration: true });
  await assert.rejects(
    insertFamily(database, {
      family: 'finance',
      state: 'OFFERED',
      finance: SETTLEMENT,
      engagement: AGGREGATE,
    }),
    /alumni_contribution_families_one_reference/,
  );
  // A single matching reference is accepted.
  await insertFamily(database, {
    family: 'finance',
    state: 'OFFERED',
    finance: SETTLEMENT,
  });
});

test('FR-003 a record with no family reference is refused and the family matches its reference', async () => {
  const database = await setupDatabase({ withMigration: true });
  await assert.rejects(
    insertFamily(database, { family: 'finance', state: 'OFFERED' }),
    /alumni_contribution_families_one_reference/,
  );
  // An in-kind family cannot carry a finance reference.
  await assert.rejects(
    insertFamily(database, {
      family: 'in_kind',
      state: 'OFFERED',
      finance: SETTLEMENT,
    }),
    /alumni_contribution_families_one_reference/,
  );
  await insertFamily(database, {
    family: 'in_kind',
    state: 'OFFERED',
    in_kind: AGGREGATE,
  });
});

test('FR-002 legacy rows map to LEGACY_UNVERIFIED with no family reference and no settled status', async () => {
  const database = await setupDatabase({ withMigration: true });
  const family = await database.query(
    `SELECT family, state, finance_settlement_id, in_kind_aggregate_id, engagement_aggregate_id
       FROM alumni_contribution_families WHERE legacy_contribution_id = $1`,
    [LEGACY],
  );
  assert.equal(family.rows.length, 1);
  assert.deepEqual(family.rows[0], {
    family: 'LEGACY_UNVERIFIED',
    state: 'LEGACY_UNVERIFIED',
    finance_settlement_id: null,
    in_kind_aggregate_id: null,
    engagement_aggregate_id: null,
  });
  const legacy = await database.query(
    `SELECT status FROM alumni_contributions WHERE id = $1`,
    [LEGACY],
  );
  assert.equal(legacy.rows[0].status, 'LEGACY_UNVERIFIED');
  // The status default is no longer the settled-looking 'received'.
  await database.exec(`
    INSERT INTO alumni_contributions (tenant_id, alumni_id, contribution_type)
    VALUES ('${TENANT}', '${ALUMNUS}', 'financial');
  `);
  const fresh = await database.query(
    `SELECT status FROM alumni_contributions WHERE status <> 'LEGACY_UNVERIFIED'`,
  );
  assert.equal(fresh.rows.length, 0);
});

test('FR-007 offer, acceptance and allocation instants are stored separately and never merged', async () => {
  const database = await setupDatabase({ withMigration: true });
  await insertFamily(database, {
    family: 'in_kind',
    state: 'ACCEPTED',
    in_kind: AGGREGATE,
  });
  const family = await database.query(
    `SELECT id FROM alumni_contribution_families WHERE in_kind_aggregate_id = $1`,
    [AGGREGATE],
  );
  const familyId = family.rows[0].id;
  const instant = (kind, utc) =>
    database.query(
      `INSERT INTO alumni_contribution_instants
         (tenant_id, contribution_family_id, kind, instant_utc, local_value, timezone_calendar_version, source)
       VALUES ($1, $2, $3, $4, $5, 'tz-2026a', 'test')`,
      [TENANT, familyId, kind, utc, `${utc} local`],
    );
  await instant('offer', '2026-03-01T09:00:00Z');
  await instant('acceptance', '2026-04-10T10:00:00Z');
  await instant('allocation', '2026-04-12T10:00:00Z');
  const rows = await database.query(
    `SELECT kind, instant_utc FROM alumni_contribution_instants
       WHERE contribution_family_id = $1 ORDER BY kind`,
    [familyId],
  );
  const byKind = Object.fromEntries(rows.rows.map((r) => [r.kind, r.instant_utc]));
  assert.notEqual(byKind.acceptance, byKind.offer);
  assert.equal(byKind.service_completion, undefined);
  // A second instant of the same kind for one family is refused.
  await assert.rejects(
    instant('offer', '2026-05-01T00:00:00Z'),
    /alumni_contribution_instants_one_per_kind/,
  );
  // A completion kind outside the closed list is refused.
  await assert.rejects(instant('completed', '2026-05-01T00:00:00Z'), /check/i);
});

test('FR-009 retired tax and receipt columns are dropped and their values are archived', async () => {
  const database = await setupDatabase({ withMigration: true });
  const columns = await database.query(
    `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'alumni_contributions'`,
  );
  const names = columns.rows.map((r) => r.column_name);
  for (const retired of ['tax_deductible', 'tax_receipt_issued', 'receipt_issued']) {
    assert.ok(!names.includes(retired), `${retired} must be retired`);
  }
  const archive = await database.query(
    `SELECT payload->>'tax_deductible' AS tax, payload->>'receipt_issued' AS receipt
       FROM alumni_contributions_legacy_quarantine WHERE source_contribution_id = $1`,
    [LEGACY],
  );
  assert.deepEqual(archive.rows[0], { tax: 'true', receipt: 'true' });
});

test('FR-003 the new tables have row level security enabled', async () => {
  const database = await setupDatabase({ withMigration: true });
  const rls = await database.query(
    `SELECT relname, relrowsecurity FROM pg_class
       WHERE relname IN ('alumni_contribution_families','alumni_contribution_instants','alumni_contributions_legacy_quarantine')`,
  );
  assert.equal(rls.rows.length, 3);
  for (const row of rls.rows) assert.equal(row.relrowsecurity, true, row.relname);
});

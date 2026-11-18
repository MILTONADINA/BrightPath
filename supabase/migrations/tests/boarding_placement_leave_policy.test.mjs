import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-BOARDING-PLACE-001 (US-06.2 / FR-002) and BP-BOARDING-LEAVE-APPROVE-001
// (US-06.5 / FR-005): placement needs the BOARDING_PLACE capability on a
// dormitory grant; leave decisions use a leave policy version separate from the
// placement policy. Both tables are RLS-enabled and closed to client roles.

const here = dirname(fileURLToPath(import.meta.url));
const placementMigration = join(
  here,
  '..',
  '20261110124136_boarding_placement_assignments.sql',
);
const leaveMigration = join(
  here,
  '..',
  '20261110124137_boarding_leave_policy_versions.sql',
);

const T = '10000000-0000-4000-8000-000000000001';
const D = '30000000-0000-4000-8000-000000000001';
const ORG = '31000000-0000-4000-8000-000000000001';
const STAFF = '40000000-0000-4000-8000-000000000001';
const INTENT_A = '50000000-0000-4000-8000-00000000000a';
const INTENT_B = '50000000-0000-4000-8000-00000000000b';

const schema = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.dormitories (id uuid PRIMARY KEY);
  INSERT INTO public.tenants VALUES ('${T}');
  INSERT INTO public.dormitories VALUES ('${D}');
`;

const open = [];
after(async () => {
  await Promise.all(open.map((pg) => pg.close()));
});

async function db() {
  const pg = new PGlite();
  open.push(pg);
  await pg.exec(schema);
  await pg.exec(await readFile(placementMigration, 'utf8'));
  await pg.exec(await readFile(leaveMigration, 'utf8'));
  return pg;
}

function placementGrant(pg, capability, revokedAt = null) {
  return pg.query(
    `INSERT INTO public.boarding_placement_assignments
       (tenant_id, organization_id, dormitory_id, staff_user_id, capability,
        granted_by, granted_at, revoked_at)
     VALUES ($1, $2, $3, $4, $5, $4, '2026-11-10T08:00:00Z', $6)`,
    [T, ORG, D, STAFF, capability, revokedAt],
  );
}

function leaveVersion(pg, version, intent = INTENT_A, org = ORG) {
  return pg.query(
    `INSERT INTO public.boarding_leave_policy_versions
       (tenant_id, organization_id, version, policy_reference, configured_by, intent_id)
     VALUES ($1, $2, $3, 'leave-policy-ref', $4, $5)`,
    [T, org, version, STAFF, intent],
  );
}

test('US-06.2 / FR-002 BP-BOARDING-PLACE-001: a BOARDING_PLACE dormitory grant is accepted', async () => {
  const pg = await db();
  await placementGrant(pg, 'BOARDING_PLACE');
});

test('US-06.2 / FR-002 BP-BOARDING-PLACE-001: any other capability is refused, so a welfare or role label cannot grant placement', async () => {
  const pg = await db();
  await assert.rejects(placementGrant(pg, 'WELFARE_READ'), /check constraint/);
  await assert.rejects(placementGrant(pg, 'WELFARE_WRITE'), /check constraint/);
});

test('US-06.2 / FR-002 BP-BOARDING-PLACE-001: a revocation cannot precede its grant', async () => {
  const pg = await db();
  await assert.rejects(
    placementGrant(pg, 'BOARDING_PLACE', '2026-11-09T08:00:00Z'),
    /check constraint/,
  );
});

test('FR-005 BP-BOARDING-LEAVE-APPROVE-001: leave policy versions are positive and unique per school and per intent', async () => {
  const pg = await db();
  await leaveVersion(pg, 1);
  await assert.rejects(leaveVersion(pg, 0, INTENT_B), /check constraint/);
  await assert.rejects(leaveVersion(pg, 1, INTENT_B), /unique/);
  await assert.rejects(leaveVersion(pg, 2, INTENT_A), /unique/);
});

test('FR-005 BP-BOARDING-LEAVE-APPROVE-001: both tables have RLS enabled and client roles are denied direct access', async () => {
  const pg = await db();
  const rls = await pg.query(
    `SELECT relname, relrowsecurity FROM pg_class
     WHERE relname IN ('boarding_placement_assignments', 'boarding_leave_policy_versions')
     ORDER BY relname`,
  );
  assert.deepEqual(
    rls.rows.map((r) => r.relrowsecurity),
    [true, true],
  );
  await placementGrant(pg, 'BOARDING_PLACE');
  await leaveVersion(pg, 1);
  await pg.exec('SET ROLE authenticated');
  await assert.rejects(
    pg.query('SELECT id FROM public.boarding_placement_assignments'),
    /permission denied/,
  );
  await assert.rejects(
    pg.query('SELECT id FROM public.boarding_leave_policy_versions'),
    /permission denied/,
  );
});

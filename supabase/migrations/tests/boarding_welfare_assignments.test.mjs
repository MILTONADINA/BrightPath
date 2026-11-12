import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-BOARDING-WELFARE-001 / FR-009 (CTO 2026-11-10): welfare access is a
// capability on an assignment, closed to WELFARE_READ and WELFARE_WRITE, and a
// grant's revocation cannot precede its grant.

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261110123444_boarding_welfare_assignments.sql',
);

const T = '10000000-0000-4000-8000-000000000001';
const D = '30000000-0000-4000-8000-000000000001';
const ORG = '31000000-0000-4000-8000-000000000001';
const STAFF = '40000000-0000-4000-8000-000000000001';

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
  await pg.exec(await readFile(migrationPath, 'utf8'));
  return pg;
}

function grantRow(pg, capability, revokedAt = null) {
  return pg.query(
    `INSERT INTO public.boarding_welfare_assignments
       (tenant_id, organization_id, dormitory_id, staff_user_id, capability,
        granted_by, granted_at, revoked_at)
     VALUES ($1, $2, $3, $4, $5, $4, '2026-11-10T08:00:00Z', $6)`,
    [T, ORG, D, STAFF, capability, revokedAt],
  );
}

test('BP-BOARDING-WELFARE-001: a WELFARE_READ or WELFARE_WRITE assignment is accepted', async () => {
  const pg = await db();
  await grantRow(pg, 'WELFARE_READ');
  await grantRow(pg, 'WELFARE_WRITE');
});

test('BP-BOARDING-WELFARE-001: any other capability, including a role label, is refused', async () => {
  const pg = await db();
  await assert.rejects(grantRow(pg, 'MATRON'));
  await assert.rejects(grantRow(pg, 'WELFARE_ADMIN'));
});

test('BP-BOARDING-WELFARE-001: a revocation cannot precede its grant', async () => {
  const pg = await db();
  await assert.rejects(
    grantRow(pg, 'WELFARE_READ', '2026-11-09T00:00:00Z'),
  );
  await grantRow(pg, 'WELFARE_READ', '2026-11-11T00:00:00Z');
});

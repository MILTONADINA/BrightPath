// Local-only evidence harness: real generated Prisma, with pg wire calls sent
// to in-process PGlite. No network socket, dotenv load or provider is involved.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const require = createRequire(new URL('../../backend/package.json', import.meta.url));
process.env.TS_NODE_PROJECT = fileURLToPath(new URL('../../backend/tsconfig.json', import.meta.url));
require('ts-node/register/transpile-only');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');

export const source = (name) => require(fileURLToPath(new URL(`../../backend/src/${name}`, import.meta.url)));
export const ids = {
  tenant: '10000000-0000-4000-8000-000000000001',
  school: '20000000-0000-4000-8000-000000000001',
  actor: '30000000-0000-4000-8000-000000000001',
  subject: '30000000-0000-4000-8000-000000000002',
  staff: '40000000-0000-4000-8000-000000000001',
  dorm: '50000000-0000-4000-8000-000000000001',
};
export const context = {
  tenantId: ids.tenant, schoolId: ids.school, actorId: ids.actor,
  scope: { tenantWide: false, organizationIds: [ids.school] },
};
export const approvers = {
  async isNamedApprover(school, family, person) {
    assert.equal(school, ids.school);
    assert.equal(person, ids.actor);
    assert.ok(['boarding.welfare.assignments', 'boarding.placement.assignments', 'employment.assignments'].includes(family));
    return true;
  },
};
export async function open() {
  const { db, files, failures } = await replayChain(fileURLToPath(new URL('../../supabase/migrations', import.meta.url)));
  assert.deepEqual(failures, [], 'whole-chain replay must have no failures');
  // Use an explicit UTC PostgreSQL session for this diagnostic probe.
  // Prisma serializes DateTime bind values without an offset; PGlite otherwise
  // inherits the host timezone and shifts persisted instants on this adapter.
  await db.exec("SET TIME ZONE 'UTC'");
  assert.deepEqual((await db.query('SHOW timezone')).rows, [{ TimeZone: 'UTC' }]);
  const pool = new Pool();
  const query = async (config, params) => {
    const sql = typeof config === 'string' ? config : config.text;
    const values = typeof config === 'string' ? params : config.values;
    const result = await db.query(sql, values ?? []);
    return {
      fields: result.fields,
      rowCount: result.affectedRows ?? result.rows.length,
      rows: result.rows.map((row) => result.fields.map((field) => {
        const value = row[field.name];
        if (value instanceof Date) return value.toISOString();
        if (value !== null && [114, 3802].includes(field.dataTypeID)) return JSON.stringify(value);
        return value;
      })),
    };
  };
  pool.query = query;
  pool.connect = async () => Object.assign(new EventEmitter(), { query, release() {} });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    await db.query(`INSERT INTO public.tenants (id, name, type, slug, country_code)
      VALUES ($1, 'Assignment row proof', 'school', 'assignment-row-proof', 'KE')`, [ids.tenant]);
    await db.transaction(async (tx) => {
      await tx.query(`INSERT INTO public.organizations (id, tenant_id, name, type, is_active)
        VALUES ($1, $2, 'Proof school', 'school', true)`, [ids.school, ids.tenant]);
      await tx.query(`INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
        VALUES ($1, $2, 'Proof school', 'k12', 'secondary')`, [ids.tenant, ids.school]);
    });
    for (const [id, email] of [[ids.actor, 'approver@example.invalid'], [ids.subject, 'subject@example.invalid']]) {
      await db.query(`INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
        VALUES ($1, $2, $3, 'Synthetic', 'Proof')`, [id, ids.tenant, email]);
    }
    await db.query(`INSERT INTO public.staff
      (id, tenant_id, organization_id, user_id, staff_number, employee_type, designation, gender, phone, hire_date)
      VALUES ($1, $2, $3, $4, 'S-1', 'teacher', 'Proof duty', 'other', '0000000000', '2026-01-01')`,
      [ids.staff, ids.tenant, ids.school, ids.subject]);
    await db.query(`INSERT INTO public.dormitories (id, tenant_id, organization_id, name, capacity)
      VALUES ($1, $2, $3, 'Proof dormitory', 1)`, [ids.dorm, ids.tenant, ids.school]);
  } catch (error) {
    await prisma.$disconnect(); await pool.end(); await db.close(); throw error;
  }
  console.log(`WHOLE_CHAIN replayed=${files.length} failures=0`);
  return {
    db, prisma,
    async close() { await prisma.$disconnect(); await pool.end(); await db.close(); },
  };
}

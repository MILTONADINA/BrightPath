// SQL-backed test projection: real stores/policies execute their predicates on
// the replayed schema. Unknown Prisma operators refuse rather than being ignored.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../../backend/node_modules/ts-node').register({
  project: 'backend/tsconfig.json', transpileOnly: true,
});
export const { asPrisma } = require('../../backend/src/common/testing/prisma-double.spec-helper.ts');
export const { MfaBindingStore } = require('../../backend/src/auth/web-ceremonies/mfa-binding.store.ts');
export const { ElevationProofCeremony } = require('../../backend/src/auth/web-ceremonies/elevation-proof.helper.ts');
export const { SessionElevationStore } = require('../../backend/src/auth/web-credentials/session-elevation.store.ts');
export const { ReleaseControlOperatorSessionSource } = require('../../backend/src/release-authority/release-authority-operator-session.source.ts');
export const { livePlatformRoleGrantRead, liveReleaseOwnerGrantRead } = require('../../backend/src/auth/role-grants/role-grant.resolver.ts');

const ident = (s) => { assert.match(s, /^[a-z_]+$/); return `"${s}"`; };
function whereSql(where, values) {
  const param = (v) => { values.push(v); return `$${values.length}`; };
  return Object.entries(where ?? {}).map(([k, v]) => {
    if (k === 'OR' || k === 'AND') return `(${v.map((w) => whereSql(w, values)).join(k === 'OR' ? ' OR ' : ' AND ')})`;
    const col = ident(k);
    if (v === null) return `${col} IS NULL`;
    if (typeof v !== 'object' || v instanceof Date) return `${col} = ${param(v)}`;
    return Object.entries(v).map(([op, val]) => {
      if (op === 'in') return `(${val.map((item) => `${col} = ${param(item)}`).join(' OR ') || 'FALSE'})`;
      const operators = { lt: '<', lte: '<=', gt: '>', gte: '>=', equals: '=' };
      assert.ok(operators[op], `unsupported operator ${op}`);
      return `${col} ${operators[op]} ${param(val)}`;
    }).join(' AND ');
  }).join(' AND ') || 'TRUE';
}

export function sqlPrisma(db) {
  const client = {};
  for (const table of ['mfa_factor_bindings', 'session_elevations', 'access_grants',
    'platform_grant_revocations', 'access_grant_revocations', 'profiles', 'bff_sessions']) {
    const findMany = async ({ where, orderBy, take } = {}) => {
      const values = [];
      const order = orderBy ? ' ORDER BY ' + Object.entries(orderBy).map(([col, dir]) => {
        assert.ok(['asc', 'desc'].includes(dir)); return `${ident(col)} ${dir}`;
      }).join(',') : '';
      const limit = take === undefined ? '' : ` LIMIT ${Number(take)}`;
      const { rows } = await db.query(`SELECT * FROM public.${ident(table)} WHERE ${whereSql(where, values)}${order}${limit}`, values);
      if (table === 'bff_sessions') for (const row of rows) {
        row.principal = (await db.query('SELECT epoch FROM bff_session_principals WHERE user_id=$1', [row.user_id])).rows[0] ?? null;
      }
      return rows;
    };
    client[table] = {
      findMany,
      findFirst: async (args) => (await findMany({ ...args, take: 1 }))[0] ?? null,
      findUnique: async (args) => (await findMany({ ...args, take: 1 }))[0] ?? null,
      create: async ({ data }) => {
        const cols = Object.keys(data);
        const { rows } = await db.query(`INSERT INTO public.${ident(table)} (${cols.map(ident)})
          VALUES (${cols.map((_, i) => `$${i + 1}`)}) RETURNING *`, Object.values(data));
        return rows[0];
      },
      updateMany: async ({ where, data }) => {
        const values = Object.values(data);
        const sets = Object.keys(data).map((col, i) => `${ident(col)}=$${i + 1}`);
        const result = await db.query(`UPDATE public.${ident(table)} SET ${sets} WHERE ${whereSql(where, values)}`, values);
        return { count: result.affectedRows ?? result.rowCount };
      },
    };
  }
  client.$transaction = async (fn) => {
    await db.query('BEGIN');
    try { const result = await fn(client); await db.query('COMMIT'); return result; }
    catch (e) { await db.query('ROLLBACK'); throw e; }
  };
  return asPrisma(client);
}

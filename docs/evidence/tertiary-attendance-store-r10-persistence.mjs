// Host-only whole-chain proof of the three governed lifecycles (real Prisma over PGlite).
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { harness } from './tertiary-attendance-store-r6-harness.mjs';

const h = await harness();
const { db, prisma, require, scope, actor, otherTenant, otherSchool } = h;
const source = name => fileURLToPath(new URL(`../../backend/src/attendance/${name}`, import.meta.url));
const { AttendanceNamedApprovers } = require(source('../tertiary-attendance/tertiary-attendance-policy.helper.ts'));

const t = scope.tenantId, o = scope.organizationId;
const second = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const me = { tenantId: t, organizationId: o, userId: actor };
const foreign = [{ ...me, tenantId: otherTenant }, { ...me, organizationId: otherSchool }];
class Named extends AttendanceNamedApprovers { isNamedApprover() { return Promise.resolve(true); } }
let failed = 0;
async function check(name, run) {
  try { await run(); console.log(`PASS ${name}`); } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}: ${String(error.message).split('\n').filter(Boolean).slice(0, 3).join(' / ').slice(0, 260)}`);
  }
}
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const uuid = n => `cccccccc-cccc-4ccc-8ccc-${String(n).padStart(12, '0')}`;
const refused = (promise, pattern) => assert.rejects(promise, error => {
  assert.match(`${error.code ?? ''} ${error.message}`, pattern);
  return true;
});

try {
  for (const id of [actor, second]) {
    await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2) ON CONFLICT (id) DO NOTHING', [id, `${id}@example.test`]);
  }
  await db.query('INSERT INTO users(id,tenant_id,email,first_name,last_name) VALUES($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [second, t, 'second@example.test', 'Test', 'Second']);
  await db.query("INSERT INTO user_roles(user_id,tenant_id,organization_id,role) VALUES($1,$2,$3,'teacher')", [second, t, o]);
  await db.exec('SET ROLE service_role');

  // ---- J147 capability grants ----
  const { TertiaryGrantLifecycleService } = require(source('tertiary-grant-lifecycle.service.ts'));
  const { recheckTertiaryCapability } = require(source('tertiary-grant-recheck.helper.ts'));
  const grants = new TertiaryGrantLifecycleService(prisma, new Named());
  const capability = 'tertiary.analytics.engagement.read';
  const request = { intent_id: uuid(1), user_id: second, capability, expires_at: '2099-01-01T00:00:00Z', reason: 'Fixture duty' };
  const holder = { ...me, userId: second };
  const recheck = who => prisma.$transaction(tx => recheckTertiaryCapability(tx, who, capability));
  let grant;
  await check('J147 grant is recorded once and replayed', async () => {
    await refused(recheck(holder), /CAPABILITY/);
    grant = await grants.grant(me, request);
    assert.equal((await grants.grant(me, request)).id, grant.id);
    assert.equal((await one('SELECT count(*)::int n FROM tertiary_attendance_capability_grants')).n, 1);
    await recheck(holder);
  });
  await check('J147 self grant is refused by the service and the database', async () => {
    await refused(grants.grant(me, { ...request, intent_id: uuid(2), user_id: actor }), /Nobody approves/);
    await refused(db.query(`INSERT INTO tertiary_attendance_capability_grants(tenant_id,organization_id,user_id,capability,granted_by,expires_at,reason,intent_id,request_digest)
      VALUES($1,$2,$3,$4,$3,'2099-01-01',$5,$6,'d')`, [t, o, actor, capability, 'r', uuid(3)]), /not_self/);
  });
  await check('J147 another tenant and another school read and write nothing', async () => {
    for (const who of foreign) {
      await refused(grants.grant(who, { ...request, intent_id: uuid(4) }), /Not found/);
      await refused(grants.revoke(who, grant.id, { intent_id: uuid(5), reason: 'x' }), /Not found/);
      await refused(recheck({ ...who, userId: second }), /CAPABILITY/);
    }
    assert.equal((await grants.list({ ...me, organizationId: otherSchool }, {})).data.length, 0);
    assert.equal((await one('SELECT count(*)::int n FROM tertiary_attendance_capability_grants WHERE revoked_at IS NULL')).n, 1);
  });
  await check('J147 the database refuses edits, deletes, truncation and an unwindowed grant', async () => {
    await refused(db.query('UPDATE tertiary_attendance_capability_grants SET expires_at=$1', ['2100-01-01']), /grant_append_only/);
    await refused(db.query('DELETE FROM tertiary_attendance_capability_grants'), /grant_append_only|permission denied/);
    await refused(db.query('TRUNCATE tertiary_attendance_capability_grants'), /grant_append_only|permission denied/);
    await refused(db.query(`INSERT INTO tertiary_attendance_capability_grants(tenant_id,organization_id,user_id,capability,granted_by,reason,intent_id,request_digest)
      VALUES($1,$2,$3,$4,$5,'r',$6,'d')`, [t, o, second, capability, actor, uuid(6)]), /attributed/);
  });
  await check('J147 revocation is applied once and ends authority', async () => {
    const revocation = { intent_id: uuid(7), reason: 'Left the post' };
    const after = await grants.revoke(me, grant.id, revocation);
    assert.equal(after.revoked_by, actor);
    assert.equal((await grants.revoke(me, grant.id, revocation)).id, grant.id);
    await refused(grants.revoke(me, grant.id, { intent_id: uuid(8), reason: 'again' }), /already revoked/);
    await refused(recheck(holder), /CAPABILITY/);
  });
  await check('J147 an expired grant denies by the database clock', async () => {
    await db.query(`INSERT INTO tertiary_attendance_capability_grants(tenant_id,organization_id,user_id,capability,granted_by,granted_at,expires_at,reason,intent_id,request_digest)
      VALUES($1,$2,$3,$4,$5,'2020-01-01','2021-01-01','r',$6,'d')`, [t, o, second, capability, actor, uuid(9)]);
    await refused(recheck(holder), /CAPABILITY/);
  });
  await check('J147 a new window after revocation is accepted', async () => {
    await grants.grant(me, { ...request, intent_id: uuid(10) });
    await recheck(holder);
    await refused(grants.grant(me, { ...request, intent_id: uuid(11) }), /current grant exists/);
  });
} finally {
  await db.exec('RESET ROLE').catch(() => {});
  await prisma.$disconnect();
  await db.close();
}
console.log(failed ? `FAIL r10 persistence: ${failed} checks` : 'PASS r10 persistence: all checks');
process.exitCode = failed ? 1 : 0;

// Repository-contract probe only: a child process runs shipped services against
// the entire committed migration chain in PGlite. No network or application env.
require('ts-node/register/transpile-only');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { SecurityGovernedConfigurationService } = require('./security-governed-configuration.service');
const { FacilitySafetyDecisionService } = require('./facility-safety-decision.service');
const { FacilityWorkOrdersService } = require('./facility-work-orders.service');

const repo = process.argv[2];
const actor = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  schoolId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  userId: '10000000-0000-4000-8000-000000000001',
};
const id = (n) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const now = new Date('2026-12-22T09:00:00Z');
let failAudit = false;
const statements = [];

function shim(connection) {
  const run = async (text, values = []) => {
    statements.push(text);
    if (failAudit && text.startsWith('INSERT INTO public.audit_logs')) throw new Error('audit unavailable');
    return connection.query(text, values);
  };
  const scalar = (value) => value && typeof value === 'object' && !(value instanceof Date) && !Array.isArray(value) ? JSON.stringify(value) : value;
  const columns = (object) => Object.keys(object).map((name) => {
    assert.match(name, /^[a-z_]+$/);
    return name;
  });
  const predicate = (where, values) => columns(where).map((name) => {
    const value = where[name];
    if (value === null) return `${name} IS NULL`;
    values.push(scalar(value));
    return `${name} = $${values.length}`;
  }).join(' AND ');
  const tx = {
    $executeRaw: (query) => run(query.text, query.values),
  };
  for (const table of ['profiles', 'facility_work_order_types', 'facility_work_orders', 'facility_work_order_events', 'facility_work_order_safety_decisions', 'audit_logs']) {
    tx[table] = {
      findFirst: async ({ where, orderBy }) => {
        const values = [];
        const filter = predicate(where, values);
        const order = (Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []).flatMap((item) => columns(item).map((name) => {
          assert.ok(['asc', 'desc'].includes(item[name]));
          return `${name} ${item[name]}`;
        }));
        const result = await run(`SELECT * FROM public.${table} WHERE ${filter}${order.length ? ` ORDER BY ${order.join(', ')}` : ''} LIMIT 1`, values);
        return result.rows[0] ?? null;
      },
      create: async ({ data }) => {
        const names = columns(data);
        return (await run(`INSERT INTO public.${table} (${names.join(', ')}) VALUES (${names.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`, names.map((name) => scalar(data[name])))).rows[0];
      },
      updateMany: async ({ where, data }) => {
        const names = columns(data);
        const values = names.map((name) => scalar(data[name]));
        const filter = predicate(where, values);
        const result = await run(`UPDATE public.${table} SET ${names.map((name, i) => `${name} = $${i + 1}`).join(', ')} WHERE ${filter}`, values);
        return { count: result.affectedRows };
      },
    };
  }
  return tx;
}

async function main() {
  const { replayChain } = await import(resolve(repo, 'scripts/lib/pglite-whole-chain-replay.mjs'));
  const { db, files, failures } = await replayChain(resolve(repo, 'supabase/migrations'));
  try {
    assert.deepEqual(failures, []);
    await db.query("INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1, 'Lifecycle Proof', 'school', 'security-lifecycle-proof', 'KE')", [actor.tenantId]);
    await db.query("WITH school AS (INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ($1, $2, 'Lifecycle School', 'school') RETURNING id) INSERT INTO public.schools (tenant_id, organization_id, name) SELECT $2, id, 'Lifecycle School' FROM school", [actor.schoolId, actor.tenantId]);
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [actor.userId]);
    await db.query("INSERT INTO public.users (id, tenant_id, email, first_name, last_name) VALUES ($1, $2, 'lifecycle@example.test', 'Lifecycle', 'Proof')", [actor.userId, actor.tenantId]);
    await db.query("INSERT INTO public.profiles (id, tenant_id, organization_id, full_name, email) VALUES ($1, $2, $3, 'Lifecycle Proof', 'lifecycle@example.test')", [actor.userId, actor.tenantId, actor.schoolId]);
    const prisma = { ...shim(db), $transaction: (fn) => db.transaction((connection) => fn(shim(connection))) };
    let revoked = false;
    const resolved = [];
    const source = {
      resolve: async (_tx, incoming, operation, at) => {
        assert.deepEqual(incoming, actor);
        assert.ok(at instanceof Date);
        resolved.push(operation);
        return revoked ? null : {
          ...actor, principalId: actor.userId, operation,
          appointedBy: '10000000-0000-4000-8000-000000000002',
          authorityReference: 'school-appointment-1',
          effectiveFrom: new Date('2026-12-01'), effectiveTo: new Date('2027-01-01'),
        };
      },
    };
    const configuration = new SecurityGovernedConfigurationService(prisma, source);
    const safety = new FacilitySafetyDecisionService(prisma, source);
    const orders = new FacilityWorkOrdersService(prisma);
    const first = { id: id(1), expectedVersion: 0, typeCode: 'repair', requiredEvidenceKinds: ['photo'] };
    const published = await configuration.publishWorkOrderType(actor, first, now);
    assert.equal(published.publication.version, 1);
    assert.equal((await configuration.publishWorkOrderType(actor, first, now)).replayed, true);
    await assert.rejects(configuration.publishWorkOrderType(actor, { ...first, id: id(2) }, now), { response: { code: 'SECURITY_LIFECYCLE_STALE_OR_REUSED' } });
    // Raised by another person: nobody certifies work they raised (FR-018).
    const raiser = '10000000-0000-4000-8000-0000000000aa';
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [raiser]);
    await db.query("INSERT INTO public.users (id, tenant_id, email, first_name, last_name) VALUES ($1, $2, 'raiser@example.test', 'Raiser', 'Proof')", [raiser, actor.tenantId]);
    await db.query("INSERT INTO public.profiles (id, tenant_id, organization_id, full_name, email) VALUES ($1, $2, $3, 'Raiser Proof', 'raiser@example.test')", [raiser, actor.tenantId, actor.schoolId]);
    await orders.create({ ...actor, userId: raiser }, { id: id(3), type_code: 'repair', title: 'Repair', location_label: 'Block A' }, now);
    // The doer is a second member: nobody records safety for their own work.
    const doer = '10000000-0000-4000-8000-000000000003';
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [doer]);
    await db.query("INSERT INTO public.users (id, tenant_id, email, first_name, last_name) VALUES ($1, $2, 'doer@example.test', 'Doer', 'Proof')", [doer, actor.tenantId]);
    await db.query("INSERT INTO public.profiles (id, tenant_id, organization_id, full_name, email) VALUES ($1, $2, $3, 'Doer Proof', 'doer@example.test')", [doer, actor.tenantId, actor.schoolId]);
    await orders.assign(actor, id(3), { intent_id: id(4), assignee_id: doer }, now);
    await configuration.publishWorkOrderType(actor, { ...first, id: id(2), expectedVersion: 1, requiredEvidenceKinds: ['certificate'] }, now);
    const worker = { ...actor, userId: doer };
    await assert.rejects(orders.complete(worker, id(3), { intent_id: id(5), evidence: [] }, now), { code: 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED' });
    assert.equal((await orders.complete(worker, id(3), { intent_id: id(5), evidence: [{ kind: 'photo', reference: 'evidence-1' }] }, now)).site_safety, 'not_decided');
    const command = { id: id(6), workOrderId: id(3), decision: 'site_safe', supersedesId: null };
    await safety.record(actor, command, now);
    assert.equal((await safety.record(actor, command, now)).replayed, true);
    assert.equal((await orders.get(actor, id(3))).site_safety, 'decided_safe');
    const correction = { ...command, id: id(7), decision: 'not_safe', supersedesId: id(6) };
    await safety.record(actor, correction, new Date(now.getTime() + 1));
    assert.equal((await orders.get(actor, id(3))).site_safety, 'decided_not_safe');
    await assert.rejects(safety.record(actor, { ...command, id: id(8) }, now), { response: { code: 'SECURITY_LIFECYCLE_STALE_OR_REUSED' } });
    failAudit = true;
    await assert.rejects(configuration.publishWorkOrderType(actor, { ...first, id: id(9), expectedVersion: 2 }, now), /audit unavailable/);
    await assert.rejects(safety.record(actor, { ...correction, id: id(10), supersedesId: id(7) }, new Date(now.getTime() + 2)), /audit unavailable/);
    failAudit = false;
    const count = async (table) => Number((await db.query(`SELECT count(*) AS n FROM public.${table}`)).rows[0].n);
    assert.equal(await count('facility_work_order_types'), 2);
    assert.equal(await count('facility_work_order_safety_decisions'), 2);
    // Unknown outcome after a rolled-back attempt is safe to retry as the same intent.
    await configuration.publishWorkOrderType(actor, { ...first, id: id(9), expectedVersion: 2 }, now);
    revoked = true;
    await assert.rejects(safety.record(actor, command, now), { response: { code: 'SECURITY_LIFECYCLE_AUTHORITY_REQUIRED' } });
    assert.ok(resolved.includes('facility.workorder_type.publish'));
    assert.ok(resolved.includes('facility.workorder.safety.record'));
    assert.ok(statements.some((text) => text.includes('pg_advisory_xact_lock')));
    const audit = await db.query("SELECT changes FROM public.audit_logs WHERE action IN ('facility.workorder_type.publish', 'facility.workorder.safety.record')");
    assert.equal(audit.rows.length, 5);
    assert.ok(audit.rows.every((row) => row.changes.authority_reference === 'school-appointment-1'));
    for (const table of ['facility_work_order_types', 'facility_work_order_safety_decisions', 'security_round_assignments']) {
      await db.query("INSERT INTO public.security_round_assignments (tenant_id, organization_id, round_id, officer_id, window_start, window_end, required_checkpoints, completion_rule) VALUES ($1, $2, gen_random_uuid(), $3, now(), now() + interval '1 hour', ARRAY['Gate'], '{}') ON CONFLICT DO NOTHING", [actor.tenantId, actor.schoolId, actor.userId]);
      for (const sql of [`UPDATE public.${table} SET tenant_id = tenant_id`, `DELETE FROM public.${table}`, `TRUNCATE public.${table} CASCADE`]) await assert.rejects(db.exec(sql), /append only/, sql);
    }
    // CASCADE reaches guarded child tables, so each table's own truncate guard is
    // also asserted from the catalogue (pg_trigger.tgtype bit 32 is TRUNCATE).
    for (const table of ['facility_work_order_types', 'facility_work_order_safety_decisions', 'security_round_assignments']) {
      const own = await db.query("SELECT count(*) AS n FROM pg_trigger WHERE tgrelid = $1::regclass AND tgfoid = 'public.security_lifecycle_history_guard'::regproc AND tgtype & 32 = 32 AND tgenabled = 'O'", [`public.${table}`]);
      assert.equal(Number(own.rows[0].n), 1, `truncate guard ${table}`);
    }
    const receipt = "action = 'facility.workorder_type.publish'";
    await assert.rejects(db.exec(`UPDATE public.audit_logs SET changes = '{}' WHERE ${receipt}`), /append only/, 'receipt update');
    await assert.rejects(db.exec(`DELETE FROM public.audit_logs WHERE ${receipt}`), /append only/, 'receipt delete');
    await assert.rejects(db.exec(`UPDATE public.audit_logs SET user_id = NULL WHERE ${receipt}`), /append only/, 'receipt user cleared while the account exists');
    // The exceptions: the audited purge, and removal with the tenant. Rolled back.
    await db.exec('BEGIN');
    await db.exec("SELECT set_config('brightpath.audit_purge', 'on', true)");
    assert.ok((await db.query(`DELETE FROM public.audit_logs WHERE ${receipt}`)).affectedRows > 0);
    await db.exec('ROLLBACK');
    await db.exec('BEGIN');
    await db.query('DELETE FROM public.organizations WHERE id = $1', [actor.schoolId]);
    for (const table of ['facility_work_order_types', 'facility_work_order_safety_decisions', 'security_round_assignments']) assert.equal(await count(table), 0, `cascade ${table}`);
    await db.exec('ROLLBACK');
    // Account removal clears the receipt's user reference; tenant removal takes
    // the receipt with it. Both run on rows of their own and are rolled back.
    await db.exec('BEGIN');
    const gone = '30000000-0000-4000-8000-000000000001';
    const lone = '30000000-0000-4000-8000-000000000002';
    await db.query("INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1, 'Lone', 'school', 'lone-receipt-proof', 'KE')", [lone]);
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [gone]);
    await db.query("INSERT INTO public.users (id, tenant_id, email, first_name, last_name) VALUES ($1, $2, 'gone@example.test', 'Gone', 'Proof')", [gone, actor.tenantId]);
    for (const [tenant, user] of [[actor.tenantId, gone], [lone, null]]) await db.query("INSERT INTO public.audit_logs (tenant_id, user_id, action, resource_type, status) VALUES ($1, $2, 'facility.workorder_type.publish', 'FacilityWorkOrderType', 'success')", [tenant, user]);
    await db.query('DELETE FROM public.users WHERE id = $1', [gone]);
    assert.equal(Number((await db.query("SELECT count(*) AS n FROM public.audit_logs WHERE user_id = $1", [gone])).rows[0].n), 0);
    await db.query('DELETE FROM public.tenants WHERE id = $1', [lone]);
    assert.equal(Number((await db.query('SELECT count(*) AS n FROM public.audit_logs WHERE tenant_id = $1', [lone])).rows[0].n), 0);
    await db.exec('ROLLBACK');
    await db.exec('SET ROLE authenticated');
    await assert.rejects(db.query('SELECT * FROM public.facility_work_order_types'), /permission denied/);
    await assert.rejects(db.query('SELECT * FROM public.facility_work_order_safety_decisions'), /permission denied/);
    await db.exec('RESET ROLE');
    console.log(`PGLITE_LIFECYCLE_PASS migrations=${files.length} replay_failures=0 types=3 safety_decisions=2 audit_receipts=5 rls=denied rollback=atomic`);
  } finally { await db.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });

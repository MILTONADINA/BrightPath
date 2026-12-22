// Round 2 copy of module-build-university-exam-policies-persistence.mjs: a draft asks
// no approver and needs a proposer role; the refusal is proven on publication.
// In-process, disposable whole-chain proof. No hosted connection or migration apply.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const backend = join(root, 'backend');
const require = createRequire(join(backend, 'package.json'));
process.env.TS_NODE_PROJECT = join(backend, 'tsconfig.json');
require('ts-node/register/transpile-only');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const { ExaminationPoliciesService } = require(join(backend, 'src/university/examination-policies/examination-policies.service.ts'));
const { POLICY_FAMILIES } = require(join(backend, 'src/university/examination-policies/policy-values.helper.ts'));
const { ids, values, context, command } = require(join(backend, 'src/university/examination-policies/policy-test.spec-helper.ts'));
const viaPrisma = createRequire(require.resolve('prisma/package.json'));
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href);
const { db, files, failures } = await replayChain(join(root, 'supabase/migrations'));
let server;
let prisma;
let pool;
try {
  assert.deepEqual(failures, []);
  console.log(`PASS: whole-chain PGlite replay (${files.length} migrations, zero failures)`);
  await db.exec("SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC'; SET session_replication_role = replica;");
  // Only synthetic parent identities bypass parent triggers. Product writes below use normal enforcement.
  async function parent(table, supplied) {
    const row = { ...supplied };
    const { rows } = await db.query(`SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema='public' AND table_name=$1 AND is_nullable='NO'
        AND column_default IS NULL AND is_generated='NEVER'`, [table]);
    for (const column of rows) {
      if (Object.hasOwn(row, column.column_name)) continue;
      row[column.column_name] = column.data_type === 'uuid' ? randomUUID()
        : ['integer', 'numeric', 'bigint'].includes(column.data_type) ? 1
        : column.data_type === 'boolean' ? false : 'fixture';
    }
    const columns = Object.keys(row);
    await db.query(`INSERT INTO public.${table} (${columns.join(',')}) VALUES (${columns.map((_, i) => `$${i+1}`).join(',')})`, columns.map((c) => row[c]));
  }
  await parent('tenants', { id: ids.tenant, slug: 'policy-fixture', country_code: 'KE' });
  await parent('organizations', { id: ids.school, tenant_id: ids.tenant, type: 'school' });
  await parent('programs', { id: ids.programme, tenant_id: ids.tenant, organization_id: ids.school, program_code: 'fixture', program_type: 'fixture' });
  for (const [index, id] of [ids.author, ids.approver].entries()) {
    await db.query('INSERT INTO auth.users(id) VALUES($1)', [id]);
    await parent('users', { id, tenant_id: ids.tenant, email: `policy-${index}@example.invalid` });
  }
  await db.exec('SET session_replication_role = origin');
  server = new PGLiteSocketServer({ db, host: '127.0.0.1', port: 0 });
  await server.start();
  const port = Number(String(server.getServerConn()).split(':').pop());
  pool = new Pool({ host: '127.0.0.1', port, user: 'postgres', database: 'postgres', max: 1 });
  prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  let granted = true;
  const grantCalls = [];
  const service = new ExaminationPoliciesService(prisma, { isNamedApprover: async (...args) => { grantCalls.push(args); return granted; } });
  const author = { ...context, userId: ids.author };
  const future = Date.now() + 60000;
  for (const family of POLICY_FAMILIES) {
    const base = { ...command(family), intentId: randomUUID(), validFrom: new Date(future), validTo: new Date(future + 3600000) };
    await assert.rejects(service.current(context, ids.school, ids.programme, family), (e) => e.response.code === 'RESEARCH.POLICY.NOT_AVAILABLE');
    const student = { ...author, roleRows: [{ role: 'student', organization_id: ids.school }] };
    await assert.rejects(service.transition(student, base), (e) => e.response.code === 'UNIVERSITY_POLICY_PROPOSER_REQUIRED');
    const callsBefore = grantCalls.length;
    const draft = await service.transition(author, base);
    assert.deepEqual(draft.evidence, base.evidence);
    assert.equal(grantCalls.length, callsBefore);
    const publish = { ...base, intentId: randomUUID(), transition: 'publish', draftId: draft.id };
    await assert.rejects(service.transition(author, publish), (e) => e.response.code === 'RESEARCH.POLICY.SELF_APPROVAL');
    const publication = await service.transition(context, publish);
    assert.equal((await service.transition(context, publish)).id, publication.id);
    await assert.rejects(service.transition(context, { ...publish, reason: 'changed intent' }), (e) => e.response.code === 'RESEARCH.POLICY.INTENT_CONFLICT');
    const projection = await prisma[family].findFirst({ where: { tenant_id: ids.tenant, organization_id: ids.school, programme_id: ids.programme, id: publication.id } });
    assert.ok(projection);
    for (const [field, expected] of Object.entries(values[family])) {
      if (['classification', 'composition', 'conflict', 'continuity', 'appeal'].includes(field)) continue;
      assert.deepEqual(projection[field], expected);
    }
    assert.equal((await service.current(context, ids.school, ids.programme, family, new Date(future + 1))).id, publication.id);
    const replacement = await service.transition(author, { ...base, intentId: randomUUID(), expectedHeadId: publication.id, validFrom: new Date(future + 1000), reason: 'reasoned correction' });
    const corrected = await service.transition(context, { ...base, intentId: randomUUID(), transition: 'publish', expectedHeadId: publication.id, draftId: replacement.id, validFrom: replacement.valid_from });
    assert.equal(corrected.previous_id, publication.id);
    await assert.rejects(service.transition(context, { ...base, intentId: randomUUID(), expectedHeadId: publication.id }), (e) => e.response.code === 'RESEARCH.POLICY.VERSION_CONFLICT');
    await assert.rejects(service.transition(context, { ...base, intentId: randomUUID(), transition: 'withdraw', expectedHeadId: corrected.id, validFrom: new Date(future + 2000) }), (e) => e.response.code === 'RESEARCH.POLICY.SELF_APPROVAL');
    const withdrawal = await service.transition(author, { ...base, intentId: randomUUID(), transition: 'withdraw', expectedHeadId: corrected.id, validFrom: new Date(future + 2000) });
    assert.equal(withdrawal.previous_id, corrected.id);
    assert.equal((await service.current(context, ids.school, ids.programme, family, new Date(future + 1))).id, publication.id);
    assert.equal((await service.current(context, ids.school, ids.programme, family, new Date(future + 1001))).id, corrected.id);
    await assert.rejects(service.current(context, ids.school, ids.programme, family, new Date(future + 2001)), (e) => e.response.code === 'RESEARCH.POLICY.NOT_AVAILABLE');
    assert.equal((await service.bound(context, ids.school, ids.programme, family, publication.id)).id, publication.id);
    await assert.rejects(service.bound({ ...context, tenantId: randomUUID() }, ids.school, ids.programme, family, publication.id), (e) => e.response.code === 'RESEARCH.POLICY.NOT_FOUND');
    granted = false;
    await assert.rejects(service.transition(context, { ...base, intentId: randomUUID(), transition: 'publish', expectedHeadId: withdrawal.id, draftId: replacement.id }), (e) => e.response.code === 'RESEARCH.POLICY.APPROVER_REQUIRED');
    granted = true;
    console.log(`PASS: ${family} real Prisma draft/publish/replay/correct/withdraw/bound-read and grant refusal`);
  }
  const { rows: counts } = await db.query('SELECT (SELECT count(*) FROM research_policy_events)::int AS events, (SELECT count(*) FROM audit_logs WHERE resource_type=\'research_policy_event\')::int AS audits, (SELECT count(*) FROM audit_facts)::int AS facts');
  assert.deepEqual(counts, [{ events: 20, audits: 20, facts: 20 }]);
  await assert.rejects(db.query('UPDATE research_policy_events SET reason=\'rewrite\''), /RESEARCH.POLICY.APPEND_ONLY/);
  await assert.rejects(db.query('DELETE FROM research_policy_events'), /RESEARCH.POLICY.APPEND_ONLY/);
  await db.exec('GRANT USAGE ON SCHEMA public TO authenticated; GRANT SELECT ON public.research_policy_events TO authenticated; SET ROLE authenticated;');
  assert.deepEqual((await db.query('SELECT * FROM public.research_policy_events')).rows, []);
  await db.exec('RESET ROLE');
  console.log('PASS: 20 policy events, 20 legacy audits, 20 chained facts; append-only and independent RLS refusals');
  await db.exec(`CREATE FUNCTION public.policy_probe_audit_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'probe audit refusal'; END $$;
    CREATE TRIGGER policy_probe_audit_failure BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION public.policy_probe_audit_failure();`);
  const scope = { tenant_id: ids.tenant, organization_id: ids.school, programme_id: ids.programme, family: 'capstone_rules' };
  const head = await prisma.research_policy_events.findFirst({ where: scope, orderBy: { revision: 'desc' } });
  await assert.rejects(service.transition(author, { ...command('capstone_rules'), intentId: randomUUID(), expectedHeadId: head.id, validFrom: new Date(future + 3000), validTo: null, values: { classification: 'non_capstone', rationale: 'explicit institution classification' } }), /probe audit refusal/);
  assert.equal(await prisma.research_policy_events.count({ where: scope }), 5);
  console.log('PASS: real audit insertion failure rolls back the policy append');
  await db.exec('DROP TRIGGER policy_probe_audit_failure ON public.audit_logs; DROP FUNCTION public.policy_probe_audit_failure();');
  const classification = { ...command('capstone_rules'), intentId: randomUUID(), expectedHeadId: head.id,
    validFrom: new Date(future + 3000), validTo: null,
    values: { classification: 'non_capstone', rationale: 'explicit institution classification' } };
  const classificationDraft = await service.transition(author, classification);
  const classificationPublication = await service.transition(context, { ...classification, intentId: randomUUID(), transition: 'publish', draftId: classificationDraft.id });
  assert.equal((await service.current(context, ids.school, ids.programme, 'capstone_rules', new Date(future + 3001))).values.classification, 'non_capstone');
  assert.equal(await prisma.capstone_rules.count({ where: { tenant_id: ids.tenant, organization_id: ids.school, programme_id: ids.programme, id: classificationPublication.id } }), 0);
  console.log('PASS: explicit non-capstone classification persists without fabricating a capstone rule');
} finally {
  if (prisma) await prisma.$disconnect();
  if (pool) await pool.end();
  if (server) await server.stop();
  await db.close();
}

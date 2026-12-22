// Run from the checkout root. Repo-contract tier only: requires the whole migration corpus.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(process.argv[2]);
const require = createRequire(resolve(root, 'backend/package.json'));
process.env.TS_NODE_PROJECT = resolve(root, 'backend/tsconfig.json');
require('ts-node/register/transpile-only');
const { AlumniQuietHoursService } = require(resolve(root, 'backend/src/alumni/governed-policies/quiet-hours.service.ts'));
const { AlumniFeedbackGrantsService } = require(resolve(root, 'backend/src/alumni/governed-policies/feedback-grants.service.ts'));
const { replayChain } = await import(pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs')));
const baseline = JSON.parse(readFileSync(resolve(root, 'scripts/pglite-whole-chain-replay-baseline.json'), 'utf8'));
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
try {
  // Compare exact failure identities, not merely their count.
  assert.deepEqual(failures, baseline.replay_failures);
  const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const actor = { tenantId: id(1), organizationId: id(2), userId: id(3) };
  const approver = { ...actor, userId: id(4) };
  const requiredColumns = new Map();
  const insert = async (table, data) => {
    assert.match(table, /^[a-z_]+$/);
    if (!requiredColumns.has(table)) {
      requiredColumns.set(table, (await db.query(`SELECT column_name FROM information_schema.columns
        WHERE table_schema='public' AND table_name=$1 AND is_nullable='NO' AND column_default IS NULL AND is_identity='NO'`, [table])).rows.map(r => r.column_name));
    }
    const missing = requiredColumns.get(table).filter(field => !(field in data));
    assert.equal(missing.length, 0, `fixture missing ${table}: ${missing.join(',')}`);
    const fields = Object.keys(data);
    for (const field of fields) assert.match(field, /^[a-z_]+$/);
    const values = Object.values(data).map(v => v instanceof Date ? v.toISOString() :
      v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
    return (await db.query(`INSERT INTO public.${table} (${fields.join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, values)).rows[0];
  };
  await assert.rejects(insert('tenants', { id: id(99) }), /fixture missing tenants/);
  await insert('tenants', { id: id(1), name: 'Test institution', type: 'school', country_code: 'GH', slug: 'alumni-proof' });
  await db.exec('BEGIN');
  await insert('organizations', { id: id(2), tenant_id: id(1), name: 'Test school', type: 'school' });
  await insert('schools', { tenant_id: id(1), organization_id: id(2), name: 'Test school' });
  await db.exec('COMMIT');
  for (const n of [3, 4]) await insert('users', { id: id(n), tenant_id: id(1), email: `person-${n}@example.test`, first_name: 'Test', last_name: 'Person' });
  await insert('students', { id: id(5), tenant_id: id(1), organization_id: id(2), admission_number: 'alumni-1', first_name: 'Test', last_name: 'Graduate' });
  await insert('alumni', { id: id(6), tenant_id: id(1), organization_id: id(2), student_id: id(5), graduation_year: 2026 });
  await insert('alumni_events', { id: id(7), tenant_id: id(1), organization_id: id(2), event_name: 'Test event', event_date: '2026-12-22' });
  await insert('alumni_event_registrations', { id: id(8), tenant_id: id(1), event_id: id(7), alumni_id: id(6) });
  await insert('alumni_identity_bindings', { tenant_id: id(1), organization_id: id(2), principal_id: id(3), student_id: id(5), evidence_ref: 'binding-proof', intent_id: 'binding-1' });

  const hydrate = row => row && Object.fromEntries(Object.entries(row).map(([k, v]) =>
    [k, v && ['created_at', 'granted_at', 'withdrawn_at', 'effective_from'].includes(k) ? new Date(v) : v]));
  const delegate = table => ({
    create: async ({ data }) => hydrate(await insert(table, data)),
    findFirst: async ({ where, orderBy }) => {
      const params = [];
      const clauses = Object.entries(where).map(([field, value]) => {
        assert.match(field, /^[a-z_]+$/);
        if (value === null) return `${field} IS NULL`;
        if (value && typeof value === 'object') {
          if (value.path) {
            assert.deepEqual(value.path, ['effectiveFrom']);
            params.push(value.lte); return `payload->>'effectiveFrom' <= $${params.length}`;
          }
          assert.deepEqual(Object.keys(value), ['lte']);
          params.push(value.lte); return `${field} <= $${params.length}`;
        }
        params.push(value); return `${field} = $${params.length}`;
      });
      const order = orderBy ? ' ORDER BY version_no DESC' : '';
      return hydrate((await db.query(`SELECT * FROM public.${table} WHERE ${clauses.join(' AND ')}${order} LIMIT 1`, params)).rows[0] ?? null);
    },
  });
  const prisma = {
    alumni_governed_policy_receipts: delegate('alumni_governed_policy_receipts'),
    alumni_quiet_hours_policies: delegate('alumni_quiet_hours_policies'),
    alumni_event_feedback_grants: delegate('alumni_event_feedback_grants'),
    alumni_identity_bindings: delegate('alumni_identity_bindings'),
    alumni_event_registrations: { findFirst: async ({ where }) => {
      const scope = where.alumni.is;
      return (await db.query(`SELECT r.id FROM public.alumni_event_registrations r
        JOIN public.alumni a ON a.id=r.alumni_id JOIN public.students s ON s.id=a.student_id
        JOIN public.alumni_events e ON e.id=r.event_id
        WHERE r.id=$1 AND r.event_id=$2 AND r.tenant_id=$3 AND a.tenant_id=$3
          AND a.student_id=$4 AND s.organization_id=$5 AND e.tenant_id=$6
          AND e.organization_id=$7 AND a.organization_id=$8 AND s.tenant_id=$9`,
      [where.id, where.event_id, where.tenant_id, scope.student_id, scope.students.is.organization_id, where.alumni_events.is.tenant_id, where.alumni_events.is.organization_id, scope.organization_id, scope.students.is.tenant_id])).rows[0] ?? null;
    } },
    $executeRaw: async sql => (await db.query(sql.text, sql.values)).affectedRows,
    $transaction: async work => {
      await db.exec('BEGIN');
      try { const result = await work(prisma); await db.exec('COMMIT'); return result; }
      catch (error) { await db.exec('ROLLBACK'); throw error; }
    },
  };
  let failAudit = false;
  const deps = { prisma, ports: { admitted: async () => true, canPreparePolicy: async () => true, isNamedApprover: async () => true },
    audit: { logAwait: async data => {
      if (failAudit) throw new Error('audit unavailable');
      await insert('audit_logs', { tenant_id: data.tenantId, user_id: data.userId, school_id: data.schoolId,
        action: data.action, resource_type: data.resourceType, resource_id: data.resourceId, changes: data.changes, status: 'success' });
    } } };
  const quiet = new AlumniQuietHoursService(deps);
  const feedback = new AlumniFeedbackGrantsService(deps);
  const now = new Date();
  const evidence = { intentId: 'idem-0001', reason: 'School supplied', evidenceRef: 'school-receipt', provenance: 'school-policy' };
  const draft = await quiet.propose(actor, { ...evidence, timezone: 'Africa/Accra', startMinute: 1320,
    endMinute: 360, effectiveFrom: now.toISOString(), effectiveUntil: null });
  const publish = { ...evidence, intentId: 'idem-0002', proposalId: draft.receipt.id, expectedVersion: 0 };
  const result = await quiet.publish(approver, publish, now);
  assert.equal((await quiet.current(actor, now)).receiptId, result.receipt.id);
  assert.equal((await quiet.publish(approver, publish, now)).replayed, true);
  // Two publications with one not-yet-effective start: the correction must persist and win.
  const later = new Date(now.getTime() + 86_400_000);
  for (const [n, endMinute] of [[1, 400], [2, 420]]) {
    const next = await quiet.propose(actor, { ...evidence, intentId: `corr-draft-${n}`, timezone: 'Africa/Accra',
      startMinute: 1320, endMinute, effectiveFrom: later.toISOString(), effectiveUntil: null });
    await quiet.publish(approver, { ...evidence, intentId: `corr-publish-${n}`, proposalId: next.receipt.id, expectedVersion: n }, now);
  }
  assert.equal((await quiet.current(actor, later)).endMinute, 420);
  assert.equal((await quiet.bound(actor, result.receipt.id)).endMinute, 360);
  const choice = { ...evidence, intentId: 'idem-0003', eventId: id(7), participantId: id(8), audience: 'school-survey', granted: true, expectedVersion: 0 };
  const grant = await feedback.choose(actor, choice, now);
  assert.equal((await feedback.choose(actor, choice, now)).replayed, true);
  assert.equal((await feedback.currentGrant(actor, choice, new Date())).grantId, grant.receipt.target_id);
  await feedback.withCurrentGrant(actor, choice, async (tx, g) => {
    assert.equal(tx, prisma); assert.equal(g.id, grant.receipt.target_id);
    await insert('alumni_event_feedback_responses', { tenant_id: id(1), organization_id: id(2), grant_id: g.id,
      event_id: id(7), participant_id: id(8), answers: [{ question_ref: 'q1', choice_ref: 'c1' }], intent_id: 'idem-0004' });
  }, new Date());
  failAudit = true;
  const withdrawal = { ...choice, intentId: 'idem-0005', granted: false, expectedVersion: 1 };
  await assert.rejects(feedback.choose(actor, withdrawal), /audit unavailable/);
  assert.equal((await db.query("SELECT count(*)::int n FROM public.alumni_governed_policy_receipts WHERE operation='FEEDBACK_WITHDRAW'")).rows[0].n, 0);
  failAudit = false;
  await feedback.choose(actor, withdrawal);
  await assert.rejects(feedback.withCurrentGrant(actor, choice, async () => assert.fail('withdrawn grant reached response writer')),
    error => error.getResponse().code === 'ALUMNI_FEEDBACK_GRANT_MISSING');
  assert.equal((await db.query('SELECT count(*)::int n FROM public.alumni_event_feedback_responses')).rows[0].n, 1);
  assert.equal((await db.query('SELECT withdrawn_at FROM public.alumni_event_feedback_grants')).rows[0].withdrawn_at, null);
  for (const sql of ["UPDATE public.alumni_governed_policy_receipts SET reason='changed'", 'DELETE FROM public.alumni_governed_policy_receipts', 'TRUNCATE public.alumni_governed_policy_receipts'])
    await assert.rejects(db.exec(sql), /ALUMNI_POLICY_HISTORY_IMMUTABLE/);
  await db.exec('SET ROLE authenticated');
  await assert.rejects(db.query('SELECT * FROM public.alumni_governed_policy_receipts'), /permission denied/);
  await db.exec('RESET ROLE');
  console.log(`PASS alumni persistence: ${files.length} migrations replayed; exact baseline; quiet publication/readback; exact feedback grant/response/withdrawal; rollback; immutable history; direct access denied`);
} finally { await db.close(); }

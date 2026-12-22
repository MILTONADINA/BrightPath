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
const { AlumniQuietHoursService } = require(
  resolve(root, 'backend/src/alumni/governed-policies/quiet-hours.service.ts'),
);
const { AlumniFeedbackGrantsService } = require(
  resolve(
    root,
    'backend/src/alumni/governed-policies/feedback-grants.service.ts',
  ),
);
const { AlumniDirectoryDisclosureService } = require(
  resolve(
    root,
    'backend/src/alumni/governed-policies/directory-disclosure.service.ts',
  ),
);
const { AlumniCostApprovalService } = require(
  resolve(
    root,
    'backend/src/alumni/governed-policies/cost-approval.service.ts',
  ),
);
const { costApprovalInForce } = require(
  resolve(
    root,
    'backend/src/alumni/governed-policies/cost-approval-read.helper.ts',
  ),
);
const { currentDisclosurePolicy } = require(
  resolve(root, 'backend/src/alumni/alumni-directory-mentorship.helper.ts'),
);
const { submitEventFeedback } = require(
  resolve(root, 'backend/src/alumni/alumni-event-feedback.helper.ts'),
);
const { enqueuePurposeMessage, runAlumniDispatchBatch } = require(
  resolve(root, 'backend/src/alumni/alumni-consent-dispatch.helper.ts'),
);
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
// pglite-socket is a dependency of the `prisma` CLI package, resolved from there
// (as release-authority/testing/release-authority-pglite.server.mjs does).
const viaPrisma = createRequire(require.resolve('prisma/package.json'));
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);
const { replayChain } = await import(
  pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs'))
);
const baseline = JSON.parse(
  readFileSync(
    resolve(root, 'scripts/pglite-whole-chain-replay-baseline.json'),
    'utf8',
  ),
);
const { db, files, failures } = await replayChain(
  resolve(root, 'supabase/migrations'),
);
let server, prisma;
try {
  // Compare exact failure identities, not merely their count.
  assert.deepEqual(failures, baseline.replay_failures);
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const actor = { tenantId: id(1), organizationId: id(2), userId: id(3) };
  const approver = { ...actor, userId: id(4) };
  const requiredColumns = new Map();
  const insert = async (table, data) => {
    assert.match(table, /^[a-z_]+$/);
    if (!requiredColumns.has(table)) {
      requiredColumns.set(
        table,
        (
          await db.query(
            `SELECT column_name FROM information_schema.columns
        WHERE table_schema='public' AND table_name=$1 AND is_nullable='NO' AND column_default IS NULL AND is_identity='NO'`,
            [table],
          )
        ).rows.map((r) => r.column_name),
      );
    }
    const missing = requiredColumns
      .get(table)
      .filter((field) => !(field in data));
    assert.equal(
      missing.length,
      0,
      `fixture missing ${table}: ${missing.join(',')}`,
    );
    const fields = Object.keys(data);
    for (const field of fields) assert.match(field, /^[a-z_]+$/);
    const values = Object.values(data).map((v) =>
      v instanceof Date
        ? v.toISOString()
        : v !== null && typeof v === 'object'
          ? JSON.stringify(v)
          : v,
    );
    return (
      await db.query(
        `INSERT INTO public.${table} (${fields.join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
        values,
      )
    ).rows[0];
  };
  await assert.rejects(
    insert('tenants', { id: id(99) }),
    /fixture missing tenants/,
  );
  await insert('tenants', {
    id: id(1),
    name: 'Test institution',
    type: 'school',
    country_code: 'GH',
    slug: 'alumni-proof',
  });
  await db.exec('BEGIN');
  await insert('organizations', {
    id: id(2),
    tenant_id: id(1),
    name: 'Test school',
    type: 'school',
  });
  await insert('schools', {
    tenant_id: id(1),
    organization_id: id(2),
    name: 'Test school',
  });
  await db.exec('COMMIT');
  for (const n of [3, 4])
    await insert('users', {
      id: id(n),
      tenant_id: id(1),
      email: `person-${n}@example.test`,
      first_name: 'Test',
      last_name: 'Person',
    });
  await insert('students', {
    id: id(5),
    tenant_id: id(1),
    organization_id: id(2),
    admission_number: 'alumni-1',
    first_name: 'Test',
    last_name: 'Graduate',
  });
  await insert('alumni', {
    id: id(6),
    tenant_id: id(1),
    organization_id: id(2),
    student_id: id(5),
    graduation_year: 2026,
  });
  await insert('alumni_events', {
    id: id(7),
    tenant_id: id(1),
    organization_id: id(2),
    event_name: 'Test event',
    event_date: '2026-12-22',
  });
  await insert('alumni_event_registrations', {
    id: id(8),
    tenant_id: id(1),
    event_id: id(7),
    alumni_id: id(6),
  });
  await insert('alumni_identity_bindings', {
    tenant_id: id(1),
    organization_id: id(2),
    principal_id: id(3),
    student_id: id(5),
    evidence_ref: 'binding-proof',
    intent_id: 'binding-1',
  });

  // A real database clock is UTC; PGlite would take the host zone.
  await db.exec(
    "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
  );
  server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
  await server.start();
  const port = String(server.getServerConn()).split(':').pop();
  prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: `postgresql://postgres@127.0.0.1:${port}/postgres`,
      max: 1,
    }),
  });
  let failAudit = false;
  const ports = {
    admitted: async () => true,
    canPreparePolicy: async () => true,
    isNamedApprover: async () => true,
  };
  const deps = {
    prisma,
    ports,
    audit: {
      logAwait: async (data, options) => {
        if (failAudit) throw new Error('audit unavailable');
        await (options?.tx ?? prisma).audit_logs.create({
          data: {
            tenant_id: data.tenantId,
            user_id: data.userId,
            school_id: data.schoolId,
            action: data.action,
            resource_type: data.resourceType,
            resource_id: data.resourceId,
            changes: data.changes,
            status: 'success',
          },
        });
      },
    },
  };
  const quiet = new AlumniQuietHoursService(deps);
  const feedback = new AlumniFeedbackGrantsService(deps);
  const now = new Date();
  const evidence = {
    intentId: 'idem-0001',
    reason: 'School supplied',
    evidenceRef: 'school-receipt',
    provenance: 'school-policy',
  };
  const draft = await quiet.propose(actor, {
    ...evidence,
    timezone: 'Africa/Accra',
    startMinute: 1320,
    endMinute: 360,
    effectiveFrom: now.toISOString(),
    effectiveUntil: null,
  });
  const publish = {
    ...evidence,
    intentId: 'idem-0002',
    proposalId: draft.receipt.id,
    expectedVersion: 0,
  };
  const result = await quiet.publish(approver, publish, now);
  assert.equal((await quiet.current(actor, now)).receiptId, result.receipt.id);
  assert.equal((await quiet.publish(approver, publish, now)).replayed, true);
  // Two publications with one not-yet-effective start: the correction must persist and win.
  const later = new Date(now.getTime() + 86_400_000);
  for (const [n, endMinute] of [
    [1, 400],
    [2, 420],
  ]) {
    const next = await quiet.propose(actor, {
      ...evidence,
      intentId: `corr-draft-${n}`,
      timezone: 'Africa/Accra',
      startMinute: 1320,
      endMinute,
      effectiveFrom: later.toISOString(),
      effectiveUntil: null,
    });
    await quiet.publish(
      approver,
      {
        ...evidence,
        intentId: `corr-publish-${n}`,
        proposalId: next.receipt.id,
        expectedVersion: n,
      },
      now,
    );
  }
  assert.equal((await quiet.current(actor, later)).endMinute, 420);
  assert.equal((await quiet.bound(actor, result.receipt.id)).endMinute, 360);
  // The JSON-path filter excludes the two later-effective versions.
  assert.equal(
    (await quiet.current(actor, now)).receiptId,
    result.receipt.id,
    'a version not yet in force was returned',
  );
  // A second school of this institution and a school of another institution.
  await db.exec('BEGIN');
  await insert('organizations', {
    id: id(12),
    tenant_id: id(1),
    name: 'Second school',
    type: 'school',
  });
  await insert('schools', {
    tenant_id: id(1),
    organization_id: id(12),
    name: 'Second school',
  });
  await db.exec('COMMIT');
  const second = { ...actor, organizationId: id(12) };
  const stranger = { ...actor, tenantId: id(21), organizationId: id(22) };
  for (const other of [second, stranger])
    await assert.rejects(
      quiet.current(other, later),
      (error) =>
        error.getResponse().code === 'ALUMNI_QUIET_HOURS_NOT_PUBLISHED',
      'another school read this policy',
    );
  const theirs = await quiet.propose(second, {
    ...evidence,
    intentId: 'second-draft',
    timezone: 'Africa/Accra',
    startMinute: 1320,
    endMinute: 500,
    effectiveFrom: later.toISOString(),
    effectiveUntil: null,
  });
  await quiet.publish(
    { ...approver, organizationId: id(12) },
    {
      ...evidence,
      intentId: 'second-publish',
      proposalId: theirs.receipt.id,
      expectedVersion: 0,
    },
    now,
  );
  assert.equal((await quiet.current(second, later)).endMinute, 500);
  assert.equal((await quiet.current(actor, later)).endMinute, 420);
  const choice = {
    ...evidence,
    intentId: 'idem-0003',
    eventId: id(7),
    participantId: id(8),
    audience: 'school-survey',
    granted: true,
    expectedVersion: 0,
  };
  const grant = await feedback.choose(actor, choice, now);
  assert.equal((await feedback.choose(actor, choice, now)).replayed, true);
  assert.equal(
    (await feedback.currentGrant(actor, choice, new Date())).grantId,
    grant.receipt.target_id,
  );
  const count = async (sql) => (await db.query(sql)).rows[0].n;
  const responseCount = () =>
    count('SELECT count(*)::int n FROM public.alumni_event_feedback_responses');
  const oecDeps = { prisma, audit: deps.audit, policyPorts: ports };
  const submission = {
    tenantId: id(1),
    organizationId: id(2),
    principalId: id(3),
    eventId: id(7),
    participantId: id(8),
    intentId: 'idem-0004',
    answers: [{ question_ref: 'q1', choice_ref: 'c1' }],
  };
  for (const other of [
    { organizationId: id(12) },
    { tenantId: id(21), organizationId: id(22) },
  ])
    await assert.rejects(
      submitEventFeedback(oecDeps, { ...submission, ...other }, new Date()),
      (error) => error.getResponse().code === 'RESOURCE.NOT_FOUND',
    );
  assert.equal(await responseCount(), 0);
  failAudit = true;
  const withdrawal = {
    ...choice,
    intentId: 'idem-0005',
    granted: false,
    expectedVersion: 1,
  };
  await assert.rejects(feedback.choose(actor, withdrawal), /audit unavailable/);
  assert.equal(
    await count(
      "SELECT count(*)::int n FROM public.alumni_governed_policy_receipts WHERE operation='FEEDBACK_WITHDRAW'",
    ),
    0,
  );
  await assert.rejects(
    submitEventFeedback(oecDeps, submission, new Date()),
    /audit unavailable/,
  );
  assert.equal(
    await responseCount(),
    0,
    'a response survived its failed audit',
  );
  failAudit = false;
  await feedback.choose(actor, withdrawal);
  await assert.rejects(
    submitEventFeedback(oecDeps, submission, new Date()),
    (error) => error.getResponse().code === 'ALUMNI.CONSENT.MISSING',
    'feedback after a withdrawal was accepted',
  );
  assert.equal(await responseCount(), 0);
  assert.equal(
    (
      await db.query(
        'SELECT withdrawn_at FROM public.alumni_event_feedback_grants',
      )
    ).rows[0].withdrawn_at,
    null,
  );
  // A second event with a standing grant takes exactly one response.
  await insert('alumni_events', {
    id: id(9),
    tenant_id: id(1),
    organization_id: id(2),
    event_name: 'Second event',
    event_date: '2026-12-23',
  });
  await insert('alumni_event_registrations', {
    id: id(10),
    tenant_id: id(1),
    event_id: id(9),
    alumni_id: id(6),
  });
  await feedback.choose(
    actor,
    { ...choice, intentId: 'idem-0006', eventId: id(9), participantId: id(10) },
    new Date(),
  );
  const standing = {
    ...submission,
    intentId: 'idem-0007',
    eventId: id(9),
    participantId: id(10),
  };
  const stored = await submitEventFeedback(oecDeps, standing, new Date());
  assert.equal(
    (await submitEventFeedback(oecDeps, standing, new Date())).receipt_id,
    stored.receipt_id,
  );
  await assert.rejects(
    submitEventFeedback(
      oecDeps,
      { ...standing, intentId: 'idem-0008' },
      new Date(),
    ),
    (error) => error.getResponse().code === 'ALUMNI.INTENT.REUSED',
  );
  assert.equal(await responseCount(), 1);
  // Dispatch reads the published version and keeps to its own school.
  await insert('alumni_purpose_consents', {
    tenant_id: id(1),
    organization_id: id(2),
    alumni_id: id(6),
    purpose: 'EVENT_REMINDER',
    channel: 'EMAIL',
    max_per_period: 1,
    period: 'MONTH',
    intent_id: id(31),
    intent_digest: 'digest',
    receipt_id: id(30),
    granted_at: now,
  });
  const jcDeps = {
    prisma,
    audit: deps.audit,
    policyPorts: ports,
    ports: {
      flagEnabled: async () => true,
      providerApproved: async () => true,
      deliver: async () => 'SENT',
    },
  };
  const noon = new Date(later.getTime() + 2 * 86_400_000);
  noon.setUTCHours(12, 0, 0, 0);
  assert.equal(
    (
      await enqueuePurposeMessage(
        jcDeps,
        actor,
        {
          organization_id: id(2),
          purpose: 'EVENT_REMINDER',
          channel: 'EMAIL',
          urgent: false,
          reference_id: 'reminder-1',
          alumni_ids: [id(6)],
        },
        now,
      )
    ).queued,
    1,
  );
  const job = { tenantId: id(1), organizationId: id(2), approverUserId: id(4) };
  assert.deepEqual(
    await runAlumniDispatchBatch(
      jcDeps,
      { ...job, organizationId: id(12) },
      noon,
    ),
    { sent: 0, dropped: 0, indeterminate: 0, skipped: 0 },
  );
  assert.deepEqual(await runAlumniDispatchBatch(jcDeps, job, noon), {
    sent: 1,
    dropped: 0,
    indeterminate: 0,
    skipped: 0,
  });
  // J137: publications through the real client, against the one-open-row index.
  const directory = new AlumniDirectoryDisclosureService(deps);
  const at = new Date(Date.now() + 60_000);
  const inDays = (n) => new Date(at.getTime() + n * 86_400_000);
  const publishDirectory = async (version, minCohort, from) => {
    const proposal = await directory.propose(actor, {
      ...evidence,
      intentId: `dir-draft-${version}`,
      minCohort,
      mode: 'DENY',
      effectiveFrom: from.toISOString(),
      effectiveUntil: null,
    });
    return directory.publish(approver, {
      ...evidence,
      intentId: `dir-publish-${version}`,
      proposalId: proposal.receipt.id,
      expectedVersion: version,
    });
  };
  const dmScope = { tenantId: id(1), organizationId: id(2), actorId: id(3) };
  const cohort = async (when, where = dmScope) =>
    (await currentDisclosurePolicy(prisma, where, when))?.minCohort ?? null;
  assert.equal(await cohort(inDays(9)), null);
  await publishDirectory(0, 10, at);
  await publishDirectory(1, 20, inDays(2));
  await publishDirectory(2, 30, inDays(4));
  assert.deepEqual(
    [
      await cohort(new Date(at.getTime() - 1)),
      await cohort(at),
      await cohort(inDays(3)),
      await cohort(inDays(4)),
    ],
    [null, 10, 20, 30],
  );
  for (const other of [
    { ...dmScope, organizationId: id(12) },
    { ...dmScope, tenantId: id(21) },
  ])
    assert.equal(await cohort(inDays(9), other), null);
  assert.equal(
    (await directory.list(approver, { limit: 2 })).data.length,
    2,
    'keyset page',
  );
  for (const [n, operation, constraint] of [
    [1, 'DIRECTORY_PUBLISH', /alumni_policy_independent_disclosure_publisher/],
    [2, 'COST_APPROVE', /alumni_policy_independent_cost_approver/],
  ])
    await assert.rejects(
      db.query(
        `INSERT INTO public.alumni_governed_policy_receipts
         (tenant_id, organization_id, stream, version_no, operation, actor_id, subject_id, reason, evidence_ref, provenance, payload, intent_id, intent_digest)
         VALUES ($1,$2,$4,1,$5,$3,$3,'r','e','p','{}',$4,'d')`,
        [id(1), id(2), id(3), `self-${n}`, operation],
      ),
      constraint,
    );
  // J174: request, approval, supersession by revocation through the real client.
  const costs = new AlumniCostApprovalService(deps);
  const mine = { tenant_id: id(1), organization_id: id(2) };
  const paid = (when, scope = mine) =>
    costApprovalInForce(prisma, scope, 'EVENT_REMINDER', 'SMS', when);
  assert.equal(await paid(new Date()), false);
  const asked = await costs.request(actor, {
    ...evidence,
    intentId: 'cost-request-1',
    purpose: 'EVENT_REMINDER',
    channel: 'SMS',
    budgetReference: 'line 12',
    amountMinor: '250000',
    currency: 'GHS',
    expiresAt: null,
  });
  const decision = {
    ...evidence,
    intentId: 'cost-approve-1',
    requestId: asked.receipt.id,
    expectedVersion: 0,
  };
  const approvedAt = new Date();
  await costs.approve(approver, decision, approvedAt);
  assert.equal((await costs.approve(approver, decision)).replayed, true);
  assert.equal(await paid(approvedAt), true);
  for (const other of [
    { ...mine, organization_id: id(12) },
    { ...mine, tenant_id: id(21) },
  ])
    assert.equal(await paid(approvedAt, other), false);
  const revokedAt = new Date(approvedAt.getTime() + 1000);
  await costs.revoke(
    approver,
    {
      ...evidence,
      intentId: 'cost-revoke-1',
      purpose: 'EVENT_REMINDER',
      channel: 'SMS',
      expectedVersion: 1,
    },
    revokedAt,
  );
  assert.equal(await paid(revokedAt), false);
  assert.equal(await paid(approvedAt), true);
  assert.equal(
    await count(
      'SELECT count(*)::int n FROM public.alumni_cost_owner_approvals WHERE revoked_at IS NULL',
    ),
    1,
    'the superseded approval row was edited',
  );
  for (const sql of [
    "UPDATE public.alumni_governed_policy_receipts SET reason='changed'",
    'DELETE FROM public.alumni_governed_policy_receipts',
    'TRUNCATE public.alumni_governed_policy_receipts',
  ])
    await assert.rejects(db.exec(sql), /ALUMNI_POLICY_HISTORY_IMMUTABLE/);
  await db.exec('SET ROLE authenticated');
  await assert.rejects(
    db.query('SELECT * FROM public.alumni_governed_policy_receipts'),
    /permission denied/,
  );
  await db.exec('RESET ROLE');
  console.log(
    `PASS alumni persistence: ${files.length} migrations replayed; exact baseline; quiet publication/readback through real Prisma; other schools excluded; both consumers; exact feedback grant/response/withdrawal; rollback; disclosure-policy publication windows; cost approval and supersession; immutable history; direct access denied`,
  );
} finally {
  await prisma?.$disconnect();
  await server?.stop();
  await db.close();
}

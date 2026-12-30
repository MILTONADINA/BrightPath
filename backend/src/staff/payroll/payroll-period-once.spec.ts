/**
 * Feature 29 D29-PERIOD-ONCE (BM-200 M1, M2): a period is paid once. Real
 * routes, real guard chain, access_grants only; the sign-in guard is the one
 * guard replaced.
 */
import { INestApplication } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  APPROVER,
  boot,
  call,
  OFFICER,
  PREPARER,
  TENANT,
  type World,
  world,
} from './payroll-grant-world.spec-helper';
import { payrollDigest } from './payroll-digest';
import { sandboxEvidenceSignature } from './payroll-evidence';
import type { PayrollRuleSet } from './payroll-policy';
import { PayrollProviderEvidenceService } from './payroll-provider-evidence.service';
import {
  createRunDto,
  ORG,
  PAYROLL_ENV,
  RULE_SET,
  runRequest,
  seedStoredPayroll,
  STAFF1,
  STAFF2,
} from './payroll-test-fixture';

const saved = Object.fromEntries(
  Object.keys(PAYROLL_ENV).map((k) => [k, process.env[k]]),
);
let app: INestApplication;
beforeEach(() => Object.assign(process.env, PAYROLL_ENV));
afterEach(async () => {
  await app.close();
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

const RUNS = '/payroll/runs';

async function start() {
  const w = world();
  w.named(PREPARER, 'payroll.prepare');
  w.named(APPROVER, 'payroll.approve');
  w.named(APPROVER, approverOperation('payroll.run_approval'), {
    mfa_condition: 'NONE',
    effective_to: new Date(Date.now() + 86_400_000),
  });
  w.named(OFFICER, 'payroll.payment.initiate');
  w.named(OFFICER, 'payroll.export');
  app = await boot(w);
  return w;
}

/** The school's approved pay terms now state these base amounts. */
function pay(w: World, first: string, second: string) {
  const scenario = createRunDto();
  const [a, b] = scenario.members;
  seedStoredPayroll(
    w.db,
    {
      ...scenario,
      members: [
        { ...a, base: { ...a.base, amount: first } },
        { ...b, base: { ...b.base, amount: second } },
      ],
    },
    TENANT,
  );
}

const freeze = (start = '2026-11-01', end = '2026-11-30') =>
  call(app, 'post', RUNS, PREPARER, {
    ...runRequest(createRunDto()),
    periodStart: start,
    periodEnd: end,
  });

async function approve(runId: string) {
  await call(app, 'post', `${RUNS}/${runId}/calculations`, PREPARER).expect(
    201,
  );
  await call(app, 'post', `${RUNS}/${runId}/approvals`, APPROVER).expect(201);
}

async function approvedRun() {
  const made = await freeze().expect(201);
  const { runId } = made.body as { runId: string };
  await approve(runId);
  return runId;
}

const initiate = (runId: string) =>
  call(app, 'post', `${RUNS}/${runId}/instructions`, OFFICER, {
    intentId: `intent-${runId}`,
  });

const changeSource = (runId: string) =>
  call(app, 'post', `${RUNS}/${runId}/source-changes`, PREPARER);

async function successorOf(runId: string) {
  const changed = await changeSource(runId).expect(201);
  const next = (changed.body as { run: { runId: string } }).run.runId;
  await approve(next);
  return next;
}

const instructions = (w: World, runId?: string) =>
  w.db.__tables.payroll_instructions.filter(
    (i) => runId === undefined || i.run_id === runId,
  );

const amounts = (w: World, runId: string) =>
  Object.fromEntries(
    instructions(w, runId).map((i) => [i.employee_id, i.amount_text]),
  );

/** The approved net of each employee on a run. */
function nets(w: World, runId: string): Record<string, string> {
  const calculation = w.db.__tables.payroll_calculations.find(
    (c) => c.run_id === runId,
  );
  return Object.fromEntries(
    w.db.__tables.payroll_lines
      .filter((l) => l.calculation_id === calculation?.id && l.kind === 'NET')
      .map((l) => [l.employee_id, l.amount_text]),
  );
}

const minus = (a: string, b: string) =>
  new Prisma.Decimal(a).minus(b).toFixed(2);

/** A statement signed with the sandbox provider key. */
const statement = (batchId: string, evidenceRef: string) => ({
  evidenceRef,
  environment: 'SANDBOX' as const,
  signature: sandboxEvidenceSignature(
    PAYROLL_ENV.PAYROLL_SANDBOX_EVIDENCE_KEY,
    { batchId, evidenceRef, environment: 'SANDBOX' },
  ),
});

/** The provider accepts the batch, then the bank returns one instruction. */
async function returned(w: World, runId: string, employeeId: string) {
  w.named(OFFICER, 'payroll.reconcile');
  const batchId = 'batch-returned';
  await call(
    app,
    'post',
    `${RUNS}/${runId}/payment-batches/acceptance`,
    OFFICER,
    { batchId, ...statement(batchId, 'accept-returned') },
  ).expect(201);
  const id = `${runId}:${employeeId}`;
  const { amount_text } = instructions(w, runId).find((i) => i.id === id)!;
  await call(app, 'post', `${RUNS}/${runId}/payment-returns`, OFFICER, {
    returnId: 'ret-returned',
    instructionId: id,
    ...statement(
      `return:ret-returned:${id}:${employeeId}:${amount_text as string}:ZAR`,
      'bank-returned',
    ),
  }).expect(201);
}

describe('D29-PERIOD-ONCE-001 a later version supersedes, it never adds', () => {
  it('instructs only the difference, and nothing when nothing is left', async () => {
    const w = await start();
    const first = await approvedRun();
    await initiate(first).expect(201);
    const paid = nets(w, first);
    pay(w, '1500.00', '1800.00');
    const second = await successorOf(first);
    await initiate(second).expect(201);
    const owed = nets(w, second);
    // Raised pay: the difference. Lowered pay: no instruction, no clawback.
    expect(amounts(w, second)).toEqual({
      [STAFF1]: minus(owed[STAFF1], paid[STAFF1]),
    });
    // A third version counts both earlier versions.
    pay(w, '1700.00', '2000.00');
    const third = await successorOf(second);
    await initiate(third).expect(201);
    expect(amounts(w, third)).toEqual({
      [STAFF1]: minus(nets(w, third)[STAFF1], owed[STAFF1]),
    });
  });

  it('records nothing again when only one employee changed', async () => {
    const w = await start();
    const first = await approvedRun();
    await initiate(first).expect(201);
    pay(w, '1000.00', '2500.00');
    const second = await successorOf(first);
    const answer = await initiate(second).expect(201);
    expect(answer.body).toMatchObject({ created: 1 });
    expect(Object.keys(amounts(w, second))).toEqual([STAFF2]);
  });

  it('instructs returned value again', async () => {
    const w = await start();
    const first = await approvedRun();
    await initiate(first).expect(201);
    await returned(w, first, STAFF1);
    pay(w, '1000.00', '2500.00');
    const second = await successorOf(first);
    await initiate(second).expect(201);
    expect(amounts(w, second)[STAFF1]).toBe(nets(w, second)[STAFF1]);
  });

  it('refuses to net an earlier instruction of another currency', async () => {
    const w = await start();
    const first = await approvedRun();
    await initiate(first).expect(201);
    for (const i of instructions(w, first)) i.currency = 'KES';
    pay(w, '1500.00', '2000.00');
    const second = await successorOf(first);
    const refused = await initiate(second);
    expect([refused.status, refused.body.code]).toEqual([
      409,
      'payroll.run_period_currency_conflict',
    ]);
    expect(instructions(w, second)).toEqual([]);
  });

  it('records nothing on a version closed while its initiation was under way', async () => {
    const w = await start();
    const first = await approvedRun();
    pay(w, '1500.00', '2000.00');
    const real = w.db.$transaction.bind(w.db);
    let changed: Promise<{ status: number }> | null = null;
    w.db.$transaction = async (work: never) => {
      // The source change commits after initiation read the run, before it writes.
      if (!changed) {
        changed = changeSource(first).then((r) => r);
        await changed;
      }
      return real(work);
    };
    const late = await initiate(first);
    expect((await changed!).status).toBe(201);
    expect([late.status, late.body.code]).toEqual([
      409,
      'PAYROLL.RUN.CONCURRENT_UPDATE',
    ]);
    expect(instructions(w)).toEqual([]);
  });
});

describe('D29-PERIOD-ONCE-002 unequal overlapping periods are refused', () => {
  const OVERLAP = [409, 'payroll.run_period_overlap'];

  it.each([
    ['inside it', '2026-11-10', '2026-11-20'],
    ['around it', '2026-10-15', '2026-12-15'],
    ['across its end', '2026-11-30', '2026-12-29'],
    ['across its start', '2026-10-15', '2026-11-01'],
  ])('refuses a period %s and writes nothing', async (_n, from, to) => {
    const w = await start();
    await freeze().expect(201);
    const refused = await freeze(from, to);
    expect([refused.status, refused.body.code]).toEqual(OVERLAP);
    expect(w.db.__tables.payroll_runs).toHaveLength(1);
    expect(w.db.__tables.payroll_cohort_members).toHaveLength(2);
  });

  it('accepts an adjacent period and keeps the equal-period refusal', async () => {
    await start();
    await freeze().expect(201);
    await freeze('2026-12-01', '2026-12-31').expect(201);
    const same = await freeze();
    expect([same.status, same.body.code]).toEqual([
      409,
      'PAYROLL.RUN.PERIOD_EXISTS',
    ]);
  });

  it('refuses one of two overlapping freezes that race', async () => {
    const w = await start();
    // An advisory lock held until its transaction ends, as PostgreSQL does.
    let queue = Promise.resolve();
    const db = w.db;
    db.$transaction = async (work: (tx: object) => Promise<unknown>) => {
      let release = () => undefined as void;
      const tx = Object.assign(Object.create(db) as object, {
        $executeRaw: async (sql: TemplateStringsArray) => {
          if (!sql.join('').includes('pg_advisory_xact_lock')) return 1;
          const before = queue;
          queue = new Promise<void>((done) => (release = done));
          await before;
          return 1;
        },
      });
      try {
        return await work(tx);
      } finally {
        release();
      }
    };
    const both = await Promise.all([
      freeze(),
      freeze('2026-11-10', '2026-11-20'),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(db.__tables.payroll_runs).toHaveLength(1);
  });

  it('refuses to initiate a stored run that overlaps an instructed one', async () => {
    const w = await start();
    const first = await approvedRun();
    await initiate(first).expect(201);
    const made = await freeze('2026-12-01', '2026-12-31').expect(201);
    const { runId } = made.body as { runId: string };
    await approve(runId);
    // A row stored before this rule: its period overlaps the instructed one.
    w.db.__tables.payroll_runs.find((r) => r.id === runId)!.period_start =
      new Date('2026-11-15T00:00:00Z');
    const refused = await initiate(runId);
    expect([refused.status, refused.body.code]).toEqual(OVERLAP);
    expect(instructions(w, runId)).toEqual([]);
  });
});

const bankFile = (runId: string, intentId: string) =>
  call(app, 'post', `${RUNS}/${runId}/bank-exports`, OFFICER, { intentId });

const refusal = (r: { status: number; body: { code?: string } }) => [
  r.status,
  r.body.code,
];

/** The rows of a generated bank file, as the retrieval route discloses them. */
async function fileRows(runId: string, intentId: string) {
  const made = await bankFile(runId, intentId).expect(201);
  const { exportId } = made.body as { exportId: string };
  const got = await call(
    app,
    'get',
    `${RUNS}/${runId}/bank-exports/${exportId}?purpose=payroll.bank_file`,
    OFFICER,
  ).expect(200);
  return (got.body as { bytes: string }).bytes.trim().split('\n').slice(2);
}

const NOTHING_OWED = [409, 'payroll.period_already_instructed'];

describe('D29-PERIOD-ONCE-003 bank files are netted per instruction', () => {
  it('lists only the difference a later version still owes', async () => {
    const w = await start();
    const first = await approvedRun();
    await initiate(first).expect(201);
    const paid = nets(w, first);
    pay(w, '1500.00', '2000.00');
    const second = await successorOf(first);
    const owed = minus(nets(w, second)[STAFF1], paid[STAFF1]);
    expect(await fileRows(second, 'intent-netted')).toEqual([
      `${STAFF1},ZAR,${owed}`,
    ]);
  });

  it('generates no file when nothing is left for anyone', async () => {
    const w = await start();
    const first = await approvedRun();
    await initiate(first).expect(201);
    pay(w, '500.00', '1000.00');
    const second = await successorOf(first);
    expect(refusal(await bankFile(second, 'intent-none'))).toEqual(
      NOTHING_OWED,
    );
    expect(w.db.__tables.payroll_exports).toEqual([]);
  });

  it('lists a returned instruction again and no other', async () => {
    const w = await start();
    w.named(OFFICER, 'payroll.reconcile');
    const runId = await approvedRun();
    await initiate(runId).expect(201);
    const signed = (batchId: string, evidenceRef: string) => ({
      evidenceRef,
      environment: 'SANDBOX' as const,
      signature: sandboxEvidenceSignature(
        PAYROLL_ENV.PAYROLL_SANDBOX_EVIDENCE_KEY,
        { batchId, evidenceRef, environment: 'SANDBOX' },
      ),
    });
    await call(
      app,
      'post',
      `${RUNS}/${runId}/payment-batches/acceptance`,
      OFFICER,
      { batchId: 'batch-net', ...signed('batch-net', 'accept-net') },
    ).expect(201);
    const id = `${runId}:${STAFF1}`;
    const net = nets(w, runId)[STAFF1];
    await call(app, 'post', `${RUNS}/${runId}/payment-returns`, OFFICER, {
      returnId: 'ret-net',
      instructionId: id,
      ...signed(`return:ret-net:${id}:${STAFF1}:${net}:ZAR`, 'bank-net'),
    }).expect(201);
    expect(await fileRows(runId, 'intent-after-return')).toEqual([
      `${STAFF1},ZAR,${nets(w, runId)[STAFF1]}`,
    ]);
  });
});

describe('D29-PERIOD-ONCE-004 a run pays its share of the pay period', () => {
  const WEEKS = [
    ['2026-02-01', '2026-02-07'],
    ['2026-02-08', '2026-02-14'],
    ['2026-02-15', '2026-02-21'],
    ['2026-02-22', '2026-02-28'],
  ];

  /** Freezes, approves and instructs each period; returns the value per person. */
  async function paidThrough(periods: string[][]) {
    const w = await start();
    pay(w, '1000.03', '2000.07');
    for (const [from, to] of periods) {
      const made = await freeze(from, to).expect(201);
      const { runId } = made.body as { runId: string };
      await approve(runId);
      await initiate(runId).expect(201);
    }
    const total: Record<string, string> = {};
    for (const i of instructions(w)) {
      const who = i.employee_id as string;
      total[who] = new Prisma.Decimal(total[who] ?? '0')
        .plus(i.amount_text as string)
        .toFixed(2);
    }
    return { total, count: instructions(w).length };
  }

  it('totals the same through four weekly runs and one monthly run', async () => {
    const weekly = await paidThrough(WEEKS);
    await app.close();
    const monthly = await paidThrough([['2026-02-01', '2026-02-28']]);
    expect([weekly.count, monthly.count]).toEqual([8, 2]);
    expect(weekly.total).toEqual(monthly.total);
  });

  it('pays each month its share when runs cross a month boundary', async () => {
    const crossing = await paidThrough([
      ['2026-02-01', '2026-03-10'],
      ['2026-03-11', '2026-03-31'],
    ]);
    await app.close();
    const monthly = await paidThrough([
      ['2026-02-01', '2026-02-28'],
      ['2026-03-01', '2026-03-31'],
    ]);
    expect(crossing.total).toEqual(monthly.total);
  });

  it.each([
    ['names no frequency', undefined],
    ['names a weekly frequency', 'WEEKLY'],
  ])('freezes nothing under a rule set that %s', async (_n, payFrequency) => {
    const w = await start();
    seedStoredPayroll(
      w.db,
      {
        ...createRunDto(),
        ruleSets: [{ ...RULE_SET, payFrequency } as PayrollRuleSet],
      },
      TENANT,
    );
    expect(refusal(await freeze())).toEqual([
      422,
      'payroll.rule_set_unavailable',
    ]);
    expect(w.db.__tables.payroll_runs).toEqual([]);
  });

  it.each([
    ['ends on a date that does not exist', '2026-11-01', '2026-11-31'],
    ['ends before it starts', '2026-11-20', '2026-11-10'],
  ])('writes nothing for a period that %s', async (_n, from, to) => {
    const w = await start();
    expect(refusal(await freeze(from, to))).toEqual([
      422,
      'payroll.run_period_invalid',
    ]);
    expect(w.db.__tables.payroll_runs).toEqual([]);
    expect(w.db.__tables.payroll_cohort_members).toEqual([]);
  });

  it('neither instructs nor exports a run frozen with no frequency', async () => {
    const w = await start();
    const runId = await approvedRun();
    // A run stored before this rule: its rule set names no frequency.
    for (const row of w.db.__tables.payroll_rule_sets) {
      const { payFrequency, ...document } = row.document as PayrollRuleSet;
      void payFrequency;
      Object.assign(row, { document, content_digest: payrollDigest(document) });
    }
    const none = [422, 'payroll.rule_set_unavailable'];
    expect(refusal(await initiate(runId))).toEqual(none);
    expect(refusal(await bankFile(runId, 'intent-old'))).toEqual(none);
    expect(instructions(w)).toEqual([]);
    expect(w.db.__tables.payroll_exports).toEqual([]);
  });
});

describe('D29-PERIOD-ONCE-005 one payment channel per period', () => {
  const HAS_FILE = [409, 'payroll.period_bank_file_exists'];

  it('refuses instructions and a second file beside a bank file', async () => {
    const w = await start();
    const runId = await approvedRun();
    await bankFile(runId, 'intent-file-one').expect(201);
    expect(refusal(await initiate(runId))).toEqual(HAS_FILE);
    expect(refusal(await bankFile(runId, 'intent-file-two'))).toEqual(HAS_FILE);
    await bankFile(runId, 'intent-file-one').expect(201);
    expect(instructions(w)).toEqual([]);
    expect(w.db.__tables.payroll_exports).toHaveLength(1);
  });

  it('refuses a bank file beside instructions of the same version', async () => {
    const w = await start();
    const runId = await approvedRun();
    await initiate(runId).expect(201);
    expect(refusal(await bankFile(runId, 'intent-file-one'))).toEqual([
      409,
      'payroll.period_already_instructed',
    ]);
    expect(w.db.__tables.payroll_exports).toEqual([]);
    await initiate(runId).expect(201);
  });

  it('counts the bank file of an earlier version', async () => {
    const w = await start();
    const first = await approvedRun();
    await bankFile(first, 'intent-file-one').expect(201);
    pay(w, '1500.00', '2000.00');
    const second = await successorOf(first);
    expect(refusal(await initiate(second))).toEqual(HAS_FILE);
    expect(refusal(await bankFile(second, 'intent-file-two'))).toEqual(
      HAS_FILE,
    );
    expect(instructions(w)).toEqual([]);
    expect(w.db.__tables.payroll_exports).toHaveLength(1);
  });
});

describe('D29-RETURN-BOUND a return binds to one instruction, once', () => {
  const APPLIED = [409, 'payroll.return_already_applied'];
  const UNBOUND = [422, 'payroll.provider_evidence_unauthenticated'];

  /** One accepted run and a way to post a return signed for any reference. */
  async function accepted() {
    const w = await start();
    w.named(OFFICER, 'payroll.reconcile');
    const runId = await approvedRun();
    await initiate(runId).expect(201);
    await call(
      app,
      'post',
      `${RUNS}/${runId}/payment-batches/acceptance`,
      OFFICER,
      { batchId: 'batch-bound', ...statement('batch-bound', 'accept-1') },
    ).expect(201);
    const net = nets(w, runId);
    const reference = (returnId: string, who: string, amount = net[who]) =>
      `return:${returnId}:${runId}:${who}:${who}:${amount}:ZAR`;
    const send = (returnId: string, who: string, signed: string) =>
      call(app, 'post', `${RUNS}/${runId}/payment-returns`, OFFICER, {
        returnId,
        instructionId: `${runId}:${who}`,
        ...statement(signed, `bank-${returnId}`),
      });
    const facts = () => w.db.__tables.payroll_instruction_facts.length;
    return { w, runId, reference, send, facts };
  }

  it.each([
    ['names another instruction', STAFF2, undefined],
    ['states another amount', STAFF1, '1.00'],
  ])('records nothing when the reference %s', async (_n, named, amount) => {
    const f = await accepted();
    const before = f.facts();
    const signed = f.reference('ret-1', named, amount);
    expect(refusal(await f.send('ret-1', STAFF1, signed))).toEqual(UNBOUND);
    expect(f.facts()).toBe(before);
  });

  it('records nothing for a reference without employee and amount', async () => {
    const f = await accepted();
    const short = `return:ret-1:${f.runId}:${STAFF1}`;
    expect(refusal(await f.send('ret-1', STAFF1, short))).toEqual(UNBOUND);
  });

  it('refuses a return that was already applied and changes nothing', async () => {
    const f = await accepted();
    await f.send('ret-1', STAFF1, f.reference('ret-1', STAFF1)).expect(201);
    const before = f.facts();
    for (const [returnId, who] of [
      ['ret-1', STAFF1], // the same return again
      ['ret-2', STAFF1], // a second return of the instruction
      ['ret-1', STAFF2], // its id on another instruction
    ]) {
      const signed = f.reference(returnId, who);
      expect(refusal(await f.send(returnId, who, signed))).toEqual(APPLIED);
    }
    expect(f.facts()).toBe(before);
  });

  it('refuses the return id of a return applied on another run', async () => {
    const f = await accepted();
    await f.send('ret-1', STAFF1, f.reference('ret-1', STAFF1)).expect(201);
    const made = await freeze('2026-12-01', '2026-12-31').expect(201);
    const { runId } = made.body as { runId: string };
    await approve(runId);
    await initiate(runId).expect(201);
    const other = await call(
      app,
      'post',
      `${RUNS}/${runId}/payment-returns`,
      OFFICER,
      {
        returnId: 'ret-1',
        instructionId: `${runId}:${STAFF1}`,
        ...statement('unused', 'bank-ret-1'),
      },
    );
    expect(refusal(other)).toEqual(APPLIED);
  });

  it('records a reconciled return for a stored grant holder, whole and once', async () => {
    const f = await accepted();
    const instructionId = `${f.runId}:${STAFF1}`;
    const exact = instructions(f.w, f.runId).find(
      (i) => i.id === instructionId,
    )!.amount_text as string;
    /** A verified bank return, as the sandbox provider adapter stores it. */
    const evidence = (evidenceId: string, amount: string) =>
      app.get(PayrollProviderEvidenceService).ingest(
        {
          tenantId: TENANT,
          principalId: OFFICER,
          organizationScope: { tenantWide: false, organizationIds: [ORG] },
        },
        f.runId,
        {
          evidenceId,
          instructionId,
          kind: 'RETURN',
          amount,
          currency: 'ZAR',
          ...statement(
            `RETURN|${evidenceId}|${instructionId}|${amount}|ZAR`,
            `bank-${evidenceId}`,
          ),
        },
      );
    const reconcile = (reconciliationId: string, providerEvidenceId: string) =>
      call(app, 'post', '/payroll/payment-reconciliations', OFFICER, {
        reconciliationId,
        runId: f.runId,
        instructionId,
        providerEvidenceId,
        outcome: 'RETURNED',
      });
    const written = () => [
      f.facts(),
      f.w.db.__tables.payroll_returns.length,
      f.w.db.__tables.payroll_reconciliations.length,
    ];
    await evidence('pev-short', '1.00');
    await evidence('pev-whole', exact);
    await evidence('pev-again', exact);

    const before = written();
    expect(refusal(await reconcile('rec-short', 'pev-short'))).toEqual([
      422,
      'payroll.return_reference_mismatch',
    ]);
    expect(written()).toEqual(before);

    const recorded = await reconcile('rec-whole', 'pev-whole').expect(201);
    expect(recorded.body).toEqual({
      instructionId,
      replay: false,
      state: 'RETURNED',
    });
    expect(f.w.db.__tables.payroll_reconciliations).toEqual([
      expect.objectContaining({
        instruction_id: instructionId,
        outcome: 'RETURNED',
        provider_evidence_id: 'pev-whole',
        recorded_by: OFFICER,
      }),
    ]);

    const after = written();
    expect(refusal(await reconcile('rec-again', 'pev-again'))).toEqual(APPLIED);
    expect(written()).toEqual(after);
  });
});

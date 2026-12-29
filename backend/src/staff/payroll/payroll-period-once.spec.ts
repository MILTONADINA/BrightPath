/**
 * Feature 29 D29-PERIOD-ONCE (BM-200 M1, M2): a period is paid once. Real
 * routes, real guard chain, access_grants only; the sign-in guard is the one
 * guard replaced.
 */
import { INestApplication } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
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
import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  createRunDto,
  PAYROLL_ENV,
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

/** Stored acceptance then return, as authenticated provider evidence records. */
function returned(w: World, runId: string, employeeId: string) {
  const i = instructions(w, runId).find((r) => r.employee_id === employeeId)!;
  const facts = w.db.__tables.payroll_instruction_facts;
  for (const kind of ['ACCEPTANCE', 'RETURN']) {
    const own = facts.filter((f) => f.instruction_id === i.id);
    facts.push({
      ...own[own.length - 1],
      ledger_ordinal: own.length,
      fact_id: randomUUID(),
      kind,
      evidence_authenticated: true,
      evidence_environment: 'SANDBOX',
      evidence_ref: `sandbox-${kind}`,
    });
  }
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
    returned(w, first, STAFF1);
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

describe('D29-PERIOD-ONCE-003 no second bank file for instructed value', () => {
  it('refuses the successor bank file once the period holds instructions', async () => {
    const w = await start();
    const first = await approvedRun();
    await initiate(first).expect(201);
    pay(w, '1500.00', '2000.00');
    const second = await successorOf(first);
    const refused = await call(
      app,
      'post',
      `${RUNS}/${second}/bank-exports`,
      OFFICER,
      { intentId: 'intent-second-file' },
    );
    expect([refused.status, refused.body.code]).toEqual([
      409,
      'payroll.period_already_instructed',
    ]);
    expect(w.db.__tables.payroll_exports).toEqual([]);
  });
});

const bankFile = (runId: string, intentId: string) =>
  call(app, 'post', `${RUNS}/${runId}/bank-exports`, OFFICER, { intentId });

const refusal = (r: { status: number; body: { code?: string } }) => [
  r.status,
  r.body.code,
];

describe('D29-PERIOD-ONCE-004 a run covers one whole calendar month', () => {
  const NOT_A_MONTH = [422, 'payroll.run_period_not_a_month'];

  it.each([
    ['the first half', '2026-11-01', '2026-11-15'],
    ['the second half', '2026-11-16', '2026-11-30'],
    ['one day', '2026-11-05', '2026-11-05'],
    ['two months', '2026-11-01', '2026-12-31'],
    ['a day past the month', '2026-11-01', '2026-11-31'],
  ])('refuses %s and writes nothing', async (_n, from, to) => {
    const w = await start();
    expect(refusal(await freeze(from, to))).toEqual(NOT_A_MONTH);
    expect(w.db.__tables.payroll_runs).toEqual([]);
    expect(w.db.__tables.payroll_cohort_members).toEqual([]);
  });

  it('neither instructs nor exports a stored run of another period', async () => {
    const w = await start();
    const runId = await approvedRun();
    // A row stored before this rule.
    w.db.__tables.payroll_runs.find((r) => r.id === runId)!.period_end =
      new Date('2026-11-15T00:00:00Z');
    expect(refusal(await initiate(runId))).toEqual(NOT_A_MONTH);
    expect(refusal(await bankFile(runId, 'intent-half'))).toEqual(NOT_A_MONTH);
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

describe('D29-RETURN-BOUND a signed return names its instruction', () => {
  it('records nothing on any other instruction', async () => {
    const w = await start();
    w.named(OFFICER, 'payroll.reconcile');
    const runId = await approvedRun();
    await initiate(runId).expect(201);
    const key = PAYROLL_ENV.PAYROLL_SANDBOX_EVIDENCE_KEY;
    const statement = (batchId: string, evidenceRef: string) => ({
      evidenceRef,
      environment: 'SANDBOX' as const,
      signature: sandboxEvidenceSignature(key, {
        batchId,
        evidenceRef,
        environment: 'SANDBOX',
      }),
    });
    await call(
      app,
      'post',
      `${RUNS}/${runId}/payment-batches/acceptance`,
      OFFICER,
      { batchId: 'batch-bound', ...statement('batch-bound', 'accept-1') },
    ).expect(201);
    const send = (instructionId: string) =>
      call(app, 'post', `${RUNS}/${runId}/payment-returns`, OFFICER, {
        returnId: 'ret-bound',
        instructionId,
        ...statement(`return:ret-bound:${runId}:${STAFF1}`, 'bank-return-1'),
      });
    await send(`${runId}:${STAFF1}`).expect(201);
    const before = w.db.__tables.payroll_instruction_facts.length;
    expect(refusal(await send(`${runId}:${STAFF2}`))).toEqual([
      422,
      'payroll.provider_evidence_unauthenticated',
    ]);
    expect(w.db.__tables.payroll_instruction_facts).toHaveLength(before);
  });

  it('records nothing for a statement that names no instruction', async () => {
    const w = await start();
    w.named(OFFICER, 'payroll.reconcile');
    const runId = await approvedRun();
    await initiate(runId).expect(201);
    const refused = await call(
      app,
      'post',
      `${RUNS}/${runId}/payment-returns`,
      OFFICER,
      {
        returnId: 'ret-unbound',
        instructionId: `${runId}:${STAFF1}`,
        evidenceRef: 'bank-return-2',
        environment: 'SANDBOX',
        signature: sandboxEvidenceSignature(
          PAYROLL_ENV.PAYROLL_SANDBOX_EVIDENCE_KEY,
          {
            batchId: 'return:ret-unbound',
            evidenceRef: 'bank-return-2',
            environment: 'SANDBOX',
          },
        ),
      },
    );
    expect(refusal(refused)).toEqual([
      422,
      'payroll.provider_evidence_unauthenticated',
    ]);
  });
});

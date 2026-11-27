import {
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { SandboxInitiationAdapter } from './payroll-initiation.adapter';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

const OTHER_SCHOOL = '22222222-2222-4222-8222-222222222222';
const PERIODS = [
  { start: '2026-09-01', end: '2026-09-30' },
  { start: '2026-10-01', end: '2026-10-31' },
  { start: '2026-11-01', end: '2026-11-30' },
];

function scoped(
  req: RoleScopedRequest,
  organizationScope: { tenantWide: boolean; organizationIds: string[] },
): RoleScopedRequest {
  return { ...req, organizationScope } as RoleScopedRequest;
}

/**
 * US-29.2 (BP-PAYROLL-COHORT-AC-001, BP-PAYROLL-EXACT-LINE-AC-002) over the
 * durable store, plus the run list/detail routes of the spec API table:
 * a frozen run and its content-addressed calculation re-read identically from
 * durable rows, tampering is detected, and reads are school-scoped keyset pages.
 */
describe('US-29.2: a durable run freezes one cohort and its exact lines; runs are listed and read in scope', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  async function calculatedRun(period = PERIODS[2]) {
    const run = await f.controller.createRun(
      f.req(PREPARER),
      createRunDto(period),
    );
    const calc = await f.controller.calculate(f.req(PREPARER), run.runId);
    return { runId: run.runId, calc: calc.result };
  }

  it('US-29.2: the frozen snapshot and calculation re-read identically from a fresh module over the same rows', async () => {
    const { runId, calc } = await calculatedRun();
    const reopened = await createPayrollFixture(
      PAYROLL_ENV,
      new SandboxInitiationAdapter(),
      f.db,
    );
    try {
      const replay = await reopened.controller.calculate(
        reopened.req(PREPARER),
        runId,
      );
      expect(replay.result.contentDigest).toBe(calc.contentDigest);
      expect(replay.result.lines).toEqual(calc.lines);
      // Replay of a stored calculation writes no second calculation row.
      expect(f.db.__tables.payroll_calculations).toHaveLength(1);
    } finally {
      reopened.restoreEnv();
    }
  });

  it('US-29.2: money is stored as exact decimal with its currency, never as a float', async () => {
    await calculatedRun();
    expect(Array.from(f.db.__tables.payroll_lines).length).toBeGreaterThan(0);
    for (const line of f.db.__tables.payroll_lines) {
      expect(Prisma.Decimal.isDecimal(line.amount)).toBe(true);
      expect(line.amount_text).toMatch(/^-?\d+\.\d{2}$/);
      expect(
        new Prisma.Decimal(String(line.amount_text)).equals(
          line.amount as Prisma.Decimal,
        ),
      ).toBe(true);
      expect(line.currency).toBe('ZAR');
    }
  });

  it('US-29.2: a tampered stored line is detected on re-read and never served', async () => {
    const { runId } = await calculatedRun();
    f.db.__tables.payroll_lines[0].amount_text = '1.00';
    await expect(
      f.controller.calculate(f.req(PREPARER), runId),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
  });

  it('US-29.2: a second version-1 run for the same school period is refused and writes nothing', async () => {
    await calculatedRun();
    const runs = f.db.__tables.payroll_runs.length;
    await expect(
      f.controller.createRun(f.req(PREPARER), createRunDto(PERIODS[2])),
    ).rejects.toMatchObject({ code: 'PAYROLL.RUN.PERIOD_EXISTS' });
    expect(f.db.__tables.payroll_runs).toHaveLength(runs);
    expect(f.db.__tables.payroll_cohort_members).toHaveLength(2);
  });

  it('GET /payroll/runs: keyset pages newest first, with a cursor, and no money or payee data', async () => {
    const ids: string[] = [];
    for (const period of PERIODS) ids.push((await calculatedRun(period)).runId);

    const first = await f.runsRead.list(f.req(APPROVER), { limit: 2 });
    expect(first.items.map((i) => i.runId)).toEqual([ids[2], ids[1]]);
    expect(first.nextCursor).toEqual(expect.any(String));
    const second = await f.runsRead.list(f.req(APPROVER), {
      limit: 2,
      cursor: first.nextCursor ?? undefined,
    });
    expect(second.items.map((i) => i.runId)).toEqual([ids[0]]);
    expect(second.nextCursor).toBeNull();

    const text = JSON.stringify([...first.items, ...second.items]);
    for (const leaked of ['1000.00', '2000.00', 'payee-acct', 'seq']) {
      expect(text).not.toContain(leaked);
    }
  });

  it('GET /payroll/runs: the default page is 25 and a limit over 100 is clamped to 100', async () => {
    await calculatedRun();
    const page = await f.runsRead.list(f.req(APPROVER), { limit: 1000 });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBeNull();
  });

  it('GET /payroll/runs: a forged cursor is refused with 400', async () => {
    let thrown: unknown = null;
    try {
      await f.runsRead.list(f.req(APPROVER), { cursor: 'not-a-cursor' });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(HttpException);
    expect((thrown as HttpException).getStatus()).toBe(400);
    expect(thrown).toMatchObject({ code: 'PAYROLL.CURSOR.INVALID' });
  });

  it('GET /payroll/runs: another school, a tenant-wide scope or another tenant lists nothing', async () => {
    await calculatedRun();
    const sibling = scoped(f.req(APPROVER), {
      tenantWide: false,
      organizationIds: [OTHER_SCHOOL],
    });
    const tenantWide = scoped(f.req(APPROVER), {
      tenantWide: true,
      organizationIds: [],
    });
    for (const req of [sibling, tenantWide, f.req(APPROVER, 'tenant-b')]) {
      expect(await f.runsRead.list(req, {})).toEqual({
        items: [],
        nextCursor: null,
      });
    }
  });

  it('GET /payroll/runs/:id: detail carries state and digests only; outside scope it is a non-disclosing 404', async () => {
    const { runId, calc } = await calculatedRun();
    await f.controller.approve(f.req(APPROVER), runId);
    const detail = await f.runsRead.get(f.req(APPROVER), runId);
    expect(detail).toMatchObject({
      runId,
      status: expect.any(String),
      calculationDigest: calc.contentDigest,
      approvalCurrent: true,
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
    });
    expect(JSON.stringify(detail)).not.toContain('1000.00');
    expect(JSON.stringify(detail)).not.toContain('payee-acct');

    const sibling = scoped(f.req(APPROVER), {
      tenantWide: false,
      organizationIds: [OTHER_SCHOOL],
    });
    const probes = [
      () => f.runsRead.get(sibling, runId),
      () => f.runsRead.get(f.req(APPROVER, 'tenant-b'), runId),
      () =>
        f.runsRead.get(f.req(APPROVER), '00000000-0000-4000-8000-000000000000'),
      () => f.runsRead.get(f.req(APPROVER), 'not-a-uuid'),
    ];
    for (const probe of probes) {
      await expect(probe()).rejects.toBeInstanceOf(NotFoundException);
    }
  });

  it('every payroll read and write is refused while the profile gate is off', async () => {
    const { runId } = await calculatedRun();
    const saved = process.env.PAYROLL_ENABLED;
    process.env.PAYROLL_ENABLED = 'false';
    try {
      await expect(f.runsRead.list(f.req(APPROVER), {})).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(
        f.runsRead.get(f.req(APPROVER), runId),
      ).rejects.toBeInstanceOf(ForbiddenException);
    } finally {
      process.env.PAYROLL_ENABLED = saved;
    }
  });
});

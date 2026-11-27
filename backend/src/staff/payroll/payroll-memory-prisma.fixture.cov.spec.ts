import { Prisma } from '@prisma/client';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';

describe('memoryPayrollPrisma uncovered branches', () => {
  const day = new Date('2026-01-01T00:00:00.000Z');

  it('skips unique keys that contain null, rejects duplicates, and rolls back', async () => {
    const db = memoryPayrollPrisma();
    await db.payroll_rule_sets.create({
      data: {
        tenant_id: 'tenant-a',
        organization_id: null,
        country_code: 'ZA',
        version: 'v1',
      },
    });
    const second = await db.payroll_rule_sets.create({
      data: {
        tenant_id: 'tenant-a',
        organization_id: null,
        country_code: 'ZA',
        version: 'v1',
      },
    });
    expect(second.id).toEqual(expect.any(String));

    await db.payroll_runs.create({
      data: {
        id: 'run-1',
        tenant_id: 'tenant-a',
        organization_id: 'org-1',
        period_start: day,
        period_end: day,
        version: 1,
        parent_run_id: 'parent-1',
        initiation_intent_id: 'idem-test-1',
        amount: '10.00',
      },
    });
    await expect(
      db.payroll_runs.create({
        data: {
          id: 'run-1',
          tenant_id: 'tenant-a',
          organization_id: 'org-1',
          period_start: day,
          period_end: day,
          version: 1,
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });

    await expect(
      db.$transaction(async (tx) => {
        await tx.payroll_runs.create({
          data: {
            id: 'run-2',
            tenant_id: 'tenant-a',
            organization_id: 'org-1',
            period_start: day,
            period_end: new Date('2026-02-01T00:00:00.000Z'),
            version: 1,
            parent_run_id: 'parent-2',
          },
        });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(db.__tables.payroll_runs.map((row) => row.id)).toEqual(['run-1']);
  });

  it('filters with in, lt, gt, equals, null and undefined, and orders desc', async () => {
    const db = memoryPayrollPrisma();
    await db.payroll_cohort_members.createMany({
      data: [
        {
          tenant_id: 'tenant-a',
          organization_id: 'org-1',
          run_id: 'run-1',
          employee_id: 'b',
          input_ordinal: 2,
        },
        {
          tenant_id: 'tenant-a',
          organization_id: 'org-1',
          run_id: 'run-1',
          employee_id: 'a',
          input_ordinal: 1,
        },
      ],
    });
    const ties = await db.payroll_cohort_members.findMany({
      where: { run_id: 'run-1' },
      orderBy: { run_id: 'asc' },
    });
    expect(ties).toHaveLength(2);
    const found = await db.payroll_cohort_members.findMany({
      where: {
        tenant_id: 'tenant-a',
        missing: undefined,
        organization_id: { equals: 'org-1' },
        employee_id: { in: ['a', 'b'] },
        input_ordinal: { gt: 0, lt: 3 },
        user_id: null,
      },
      orderBy: [{ run_id: 'asc' }, { input_ordinal: 'desc' }],
    });
    expect(found.map((row) => row.employee_id)).toEqual(['b', 'a']);

    const first = await db.payroll_cohort_members.findFirst({
      where: { employee_id: 'a' },
      orderBy: { employee_id: 'asc' },
    });
    expect(first?.employee_id).toBe('a');
    expect(await db.payroll_cohort_members.findFirst()).toBeTruthy();
  });

  it('pages with a compound cursor, an unknown cursor, skip and take', async () => {
    const db = memoryPayrollPrisma();
    await db.payroll_payslips.create({
      data: {
        id: 'slip-1',
        tenant_id: 'tenant-a',
        run_id: 'run-1',
        employee_id: 'emp-1',
        calculation_digest: 'd1',
        issued_at: day,
        amount: new Prisma.Decimal('1.00'),
      },
    });
    await db.payroll_instruction_facts.create({
      data: {
        tenant_id: 'tenant-a',
        organization_id: 'org-1',
        instruction_id: 'ins-1',
        ledger_ordinal: 0,
        fact_id: 'fact-1',
        recorded_at: day,
      },
    });
    const page = await db.payroll_payslips.findMany({
      orderBy: { id: 'asc' },
      cursor: { id: 'slip-1' },
      skip: 0,
      take: 1,
    });
    expect(page).toHaveLength(1);
    expect(page[0].issued_at).toEqual(day);
    const empty = await db.payroll_payslips.findMany({
      cursor: { id: 'missing' },
    });
    expect(empty).toEqual([]);

    const facts = await db.payroll_instruction_facts.findMany({
      cursor: {
        instruction_id_ledger_ordinal: {
          instruction_id: 'ins-1',
          ledger_ordinal: 0,
        },
      },
    });
    expect(facts).toHaveLength(1);
    expect(facts[0].recorded_at).toEqual(day);
  });

  it('rejects append-only updates and a revision that does not advance by one', async () => {
    const db = memoryPayrollPrisma();
    await db.payroll_runs.create({
      data: {
        id: 'run-1',
        tenant_id: 'tenant-a',
        organization_id: 'org-1',
        period_start: day,
        period_end: day,
        version: 1,
        status: 'DRAFT',
      },
    });
    await expect(
      db.payroll_runs.updateMany({
        where: { id: 'run-1' },
        data: { status: 'CALCULATED', revision: 2 },
      }),
    ).rejects.toThrow('revision must advance by one');
    await expect(
      db.payroll_lines.updateMany({
        where: { id: 'none' },
        data: { amount: '1.00' },
      }),
    ).resolves.toEqual({ count: 0 });
    await db.payroll_lines.create({
      data: {
        tenant_id: 'tenant-a',
        organization_id: 'org-1',
        calculation_id: 'calc-1',
        ordinal: 0,
        amount: '1.00',
      },
    });
    await expect(
      db.payroll_lines.updateMany({
        where: { calculation_id: 'calc-1' },
        data: { amount: '2.00' },
      }),
    ).rejects.toThrow('append-only');

    const moved = await db.payroll_runs.updateMany({
      where: { id: 'run-1', revision: 0 },
      data: { status: 'CALCULATED', revision: 1, updated_at: day },
    });
    expect(moved.count).toBe(1);
    const row = db.__tables.payroll_runs[0];
    expect(row.status).toBe('CALCULATED');
    expect(row.revision).toBe(1);
  });

  it('createMany stops on a unique violation', async () => {
    const db = memoryPayrollPrisma();
    await expect(
      db.payroll_cohort_inputs.createMany({
        data: [
          {
            tenant_id: 'tenant-a',
            organization_id: 'org-1',
            run_id: 'run-1',
            employee_id: 'emp-1',
            ordinal: 0,
          },
          {
            tenant_id: 'tenant-a',
            organization_id: 'org-1',
            run_id: 'run-1',
            employee_id: 'emp-1',
            ordinal: 0,
          },
        ],
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});

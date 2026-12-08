import { PrismaService } from '../../prisma/prisma.service';
import { PAYROLL_PAGE_SIZE } from './payroll-complete-read.helper';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';
import { PayrollRunRepository } from './payroll-run.repository';
import { loadRunRows } from './payroll-run-hydrate.helper';

const T = 't1';
const O = 'o1';
const RUN = 'run-1';
const MEMBERS = 4;

function seeded() {
  const db = memoryPayrollPrisma();
  const t = db.__tables;
  t.payroll_runs.push({
    id: RUN,
    tenant_id: T,
    organization_id: O,
    rule_set_id: 'rs',
  });
  for (let i = 0; i < MEMBERS; i++) {
    t.payroll_cohort_members.push({
      tenant_id: T,
      organization_id: O,
      run_id: RUN,
      employee_id: `e${i}`,
      input_ordinal: i,
      payee_account_id: `pa${i}`,
    });
    t.payroll_payee_accounts.push({
      id: `pa${i}`,
      tenant_id: T,
      organization_id: O,
      employee_id: `e${i}`,
      encrypted_account: `enc${i}`,
    });
  }
  return db;
}

const takesOf = (spy: jest.SpyInstance) =>
  spy.mock.calls.map((c) => (c[0] as { take?: number }).take);

describe('payroll reads carry an explicit, exact `take`', () => {
  it('hydration reads payee accounts with take = member count', async () => {
    const db = seeded();
    const payees = jest.spyOn(db.payroll_payee_accounts, 'findMany');
    const members = jest.spyOn(db.payroll_cohort_members, 'findMany');
    const rows = await loadRunRows(
      db as any,
      { tenantId: T, organizationId: O },
      RUN,
    );
    expect(rows!.payees).toHaveLength(MEMBERS);
    expect(takesOf(payees)).toEqual([MEMBERS]);
    // walked rows use the page size, never an unbounded read
    expect(takesOf(members)).toEqual([PAYROLL_PAGE_SIZE]);
  });

  it('sealedPayees reads members by page and payee accounts with take = members.length', async () => {
    const db = seeded();
    const payees = jest.spyOn(db.payroll_payee_accounts, 'findMany');
    const members = jest.spyOn(db.payroll_cohort_members, 'findMany');
    const repo = new PayrollRunRepository(
      db as unknown as PrismaService,
      {} as any,
    );
    const sealed = await repo.sealedPayees(
      { tenantId: T, organizationIds: [O] },
      RUN,
    );
    expect(sealed).toEqual(['enc0', 'enc1', 'enc2', 'enc3']);
    expect(takesOf(members)).toEqual([PAYROLL_PAGE_SIZE]);
    expect(takesOf(payees)).toEqual([MEMBERS]);
    expect(payees.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: T, id: { in: ['pa0', 'pa1', 'pa2', 'pa3'] } },
    });
  });

  it('sealedPayees makes no payee read for an empty cohort', async () => {
    const db = memoryPayrollPrisma();
    const payees = jest.spyOn(db.payroll_payee_accounts, 'findMany');
    const repo = new PayrollRunRepository(
      db as unknown as PrismaService,
      {} as any,
    );
    expect(
      await repo.sealedPayees({ tenantId: T, organizationIds: [O] }, RUN),
    ).toEqual([]);
    expect(payees).not.toHaveBeenCalled();
  });
});

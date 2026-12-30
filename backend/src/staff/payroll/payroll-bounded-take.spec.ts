import { PAYROLL_PAGE_SIZE } from './payroll-complete-read.helper';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';
import { loadRunRows } from './payroll-run-hydrate.helper';
import {
  createPayrollFixture,
  createRunDto,
  PREPARER,
} from './payroll-test-fixture';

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
    });
  }
  return db;
}

const takesOf = (spy: jest.SpyInstance) =>
  spy.mock.calls.map((c) => (c[0] as { take?: number }).take);

describe('payroll reads carry an explicit, exact `take`', () => {
  it('hydration walks members by page and reads no payee account', async () => {
    const db = seeded();
    const payees = jest.spyOn(db.payroll_payee_accounts, 'findMany');
    const members = jest.spyOn(db.payroll_cohort_members, 'findMany');
    const rows = await loadRunRows(
      db as any,
      { tenantId: T, organizationId: O },
      RUN,
    );
    expect(rows!.members).toHaveLength(MEMBERS);
    expect(payees).not.toHaveBeenCalled();
    // walked rows use the page size, never an unbounded read
    expect(takesOf(members)).toEqual([PAYROLL_PAGE_SIZE]);
  });

  it('a linked version reads its predecessor members with take = member count', async () => {
    const f = await createPayrollFixture();
    try {
      const dto = createRunDto();
      const run = await f.controller.createRun(f.req(PREPARER), dto);
      const members = jest.spyOn(f.db.payroll_cohort_members, 'findMany');
      dto.members[0].inputsDigest = 'changed';
      await f.controller.sourceChange(f.req(PREPARER), run.runId, {
        members: dto.members,
      });
      const predecessorReads = members.mock.calls.filter(
        ([args]) => args?.where?.employee_id !== undefined,
      );
      expect(predecessorReads).toHaveLength(1);
      expect(predecessorReads[0][0]).toMatchObject({
        where: { run_id: run.runId },
        take: 2,
      });
    } finally {
      f.restoreEnv();
    }
  });
});

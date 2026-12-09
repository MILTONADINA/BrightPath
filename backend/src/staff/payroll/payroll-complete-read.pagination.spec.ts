import { PrismaService } from '../../prisma/prisma.service';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';
import { PayrollRunRepository } from './payroll-run.repository';
import { loadRunRows } from './payroll-run-hydrate.helper';

/**
 * Run the REAL hydration and repository reads over several pages. The page size
 * is shrunk to 3 (via a wrapper of the real walker, so production constants stay
 * untouched) and the in-memory Prisma honours cursor / skip / take / orderBy,
 * so a dropped or repeated row on a page boundary shows up as a diff.
 */
jest.mock('./payroll-complete-read.helper', () => {
  const actual = jest.requireActual('./payroll-complete-read.helper');
  return {
    ...actual,
    readAllPayrollRows: (
      subject: string,
      fetchPage: any,
      cursorOf: any,
    ): Promise<unknown[]> =>
      actual.readAllPayrollRows(subject, fetchPage, cursorOf, {
        pageSize: 3,
        ceiling: 1000,
      }),
  };
});

const T = 't1';
const O = 'o1';
const RUN = 'run-1';
const N = 7; // 3 + 3 + 1: a short last page
const LINES = 6; // 3 + 3: a full last page costs one empty round trip

const scoped = (extra: Record<string, unknown>) => ({
  tenant_id: T,
  organization_id: O,
  run_id: RUN,
  ...extra,
});
const idx = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Insert out of order so only a working orderBy yields the expected sequence. */
const shuffled = <R>(rows: R[]): R[] => [...rows].reverse();

function seed(db: ReturnType<typeof memoryPayrollPrisma>) {
  const t = db.__tables;
  const noise = { tenant_id: T, organization_id: O, run_id: 'other-run' };
  t.payroll_runs.push({
    id: RUN,
    tenant_id: T,
    organization_id: O,
    rule_set_id: 'rs',
  });
  t.payroll_run_grants.push(
    ...shuffled(
      idx(N).map((i) => scoped({ principal_id: `p${i}`, capability: 'c' })),
    ),
    { ...noise, principal_id: 'x', capability: 'c' },
  );
  t.payroll_cohort_members.push(
    ...shuffled(
      idx(N).map((i) =>
        scoped({
          employee_id: `e${i}`,
          input_ordinal: i,
          payee_account_id: `pa${i}`,
        }),
      ),
    ),
    { ...noise, employee_id: 'x', input_ordinal: 0, payee_account_id: 'pax' },
  );
  // ties on `ordinal`: the employee_id tail must keep the cursor total
  t.payroll_cohort_inputs.push(
    ...shuffled(
      idx(N).map((i) =>
        scoped({ employee_id: `e${i}`, ordinal: Math.floor(i / 2) }),
      ),
    ),
  );
  t.payroll_calculations.push(
    ...shuffled(
      idx(N).map((i) =>
        scoped({ id: `calc${i}`, version: i + 1, content_digest: `d${i}` }),
      ),
    ),
  );
  t.payroll_lines.push(
    ...shuffled(
      idx(LINES).map((i) => ({
        tenant_id: T,
        organization_id: O,
        calculation_id: `calc${N - 1}`,
        ordinal: i,
      })),
    ),
    // a line of an older calculation must never leak in
    { tenant_id: T, organization_id: O, calculation_id: 'calc0', ordinal: 0 },
  );
  t.payroll_approvals.push(
    ...shuffled(
      idx(N).map((i) =>
        scoped({ id: `a${i}`, ordinal: i, calculation_digest: `cd${i}` }),
      ),
    ),
  );
  t.payroll_approval_invalidations.push(
    ...shuffled(
      idx(N).map((i) => ({
        tenant_id: T,
        organization_id: O,
        run_id: RUN,
        approval_id: `a${i}`,
      })),
    ),
  );
  t.payroll_exports.push(
    ...shuffled(idx(N).map((i) => scoped({ id: `x${i}`, ordinal: i }))),
  );
  t.payroll_instructions.push(
    ...shuffled(idx(N).map((i) => scoped({ id: `i${i}`, ordinal: i }))),
  );
  // ties on ledger_ordinal across instructions
  t.payroll_instruction_facts.push(
    ...shuffled(
      idx(N).map((i) =>
        scoped({
          instruction_id: `i${i}`,
          ledger_ordinal: i % 3,
          fact_id: `f${i}`,
        }),
      ),
    ),
  );
  t.payroll_reconciliations.push(
    ...shuffled(idx(N).map((i) => scoped({ reconciliation_id: `r${i}` }))),
  );
  t.payroll_corrections.push(
    ...shuffled(
      idx(N).map((i) => scoped({ correction_id: `k${i}`, ordinal: i })),
    ),
  );
  t.payroll_correction_approvals.push(
    ...shuffled(idx(N).map((i) => scoped({ correction_id: `k${i}` }))),
  );
  t.payroll_payee_accounts.push(
    ...idx(N).map((i) => ({
      id: `pa${i}`,
      tenant_id: T,
      organization_id: O,
      employee_id: `e${i}`,
      encrypted_account: `enc${i}`,
    })),
  );
}

const key = (row: Record<string, any>, cols: string[]) =>
  cols.map((c) => String(row[c])).join('|');

describe('payroll complete reads follow the cursor across pages', () => {
  let db: ReturnType<typeof memoryPayrollPrisma>;
  beforeEach(() => {
    db = memoryPayrollPrisma();
    seed(db);
  });

  it('hydrates all 12 tables plus lines with nothing dropped or repeated', async () => {
    const findMany = (name: string) =>
      jest.spyOn((db as any)[name], 'findMany');
    const spies = {
      payroll_run_grants: findMany('payroll_run_grants'),
      payroll_lines: findMany('payroll_lines'),
    };
    const rows = (await loadRunRows(
      db as any,
      { tenantId: T, organizationId: O },
      RUN,
    ))!;

    const expectKeys = (
      actual: Array<Record<string, any>>,
      cols: string[],
      expected: string[],
    ) => {
      const got = actual.map((r) => key(r, cols));
      expect(got).toHaveLength(expected.length);
      expect(new Set(got).size).toBe(got.length); // no duplicates
      expect(got).toEqual(expected); // none dropped, orderBy honoured
    };
    const seq = (f: (i: number) => string, n = N) => idx(n).map(f);

    expectKeys(
      rows.grants,
      ['principal_id'],
      seq((i) => `p${i}`),
    );
    expectKeys(
      rows.members,
      ['employee_id'],
      seq((i) => `e${i}`),
    );
    expectKeys(
      rows.inputs,
      ['employee_id'],
      seq((i) => `e${i}`),
    );
    expectKeys(
      rows.approvals,
      ['id'],
      seq((i) => `a${i}`),
    );
    expectKeys(
      rows.invalidations,
      ['approval_id'],
      seq((i) => `a${i}`),
    );
    expectKeys(
      rows.exportsRows,
      ['id'],
      seq((i) => `x${i}`),
    );
    expectKeys(
      rows.instructions,
      ['id'],
      seq((i) => `i${i}`),
    );
    // ordered by (ledger_ordinal, instruction_id)
    const factOrder = idx(N)
      .map((i) => ({ i, l: i % 3 }))
      .sort((a, b) => a.l - b.l || (`i${a.i}` < `i${b.i}` ? -1 : 1))
      .map((r) => `i${r.i}`);
    expectKeys(rows.facts, ['instruction_id'], factOrder);
    expectKeys(
      rows.reconciliations,
      ['reconciliation_id'],
      seq((i) => `r${i}`),
    );
    expectKeys(
      rows.corrections,
      ['correction_id'],
      seq((i) => `k${i}`),
    );
    expectKeys(
      rows.correctionApprovals,
      ['correction_id'],
      seq((i) => `k${i}`),
    );
    expect(rows.calculationCount).toBe(N); // all 12th-table calculations walked
    expect(rows.calculation?.id).toBe(`calc${N - 1}`); // latest = highest version
    expectKeys(
      rows.lines,
      ['calculation_id', 'ordinal'],
      seq((i) => `calc${N - 1}|${i}`, LINES),
    );
    expectKeys(
      rows.payees,
      ['id'],
      seq((i) => `pa${i}`),
    );

    // several round trips really happened (3 + 3 + 1 rows, and 3 + 3 + empty)
    expect(spies.payroll_run_grants).toHaveBeenCalledTimes(3);
    expect(spies.payroll_lines).toHaveBeenCalledTimes(3);
    expect(spies.payroll_run_grants.mock.calls[1][0]).toMatchObject({
      take: 3,
      skip: 1,
      cursor: {
        tenant_id_organization_id_run_id_principal_id_capability: {
          principal_id: 'p2',
        },
      },
    });
  });

  it('sealedPayees returns every payee account in cohort order', async () => {
    const repo = new PayrollRunRepository(
      db as unknown as PrismaService,
      {
        __vault: true,
      } as any,
    );
    const sealed = await repo.sealedPayees(
      { tenantId: T, organizationIds: [O] },
      RUN,
    );
    expect(sealed).toEqual(idx(N).map((i) => `enc${i}`));
  });

  it('currentApprovalKeys sees every approval and every invalidation', async () => {
    const repo = new PayrollRunRepository(
      db as unknown as PrismaService,
      {
        __vault: true,
      } as any,
    );
    const scope = { tenantId: T, organizationIds: [O] };
    // all 7 approvals are invalidated, spread over 3 pages: none may be current
    expect([...(await repo.currentApprovalKeys(scope, [RUN]))]).toEqual([]);
    // drop invalidations for a0, a3, a6: those (and only those) become current
    db.__tables.payroll_approval_invalidations =
      db.__tables.payroll_approval_invalidations.filter(
        (r) => !['a0', 'a3', 'a6'].includes(r.approval_id),
      );
    const current = await repo.currentApprovalKeys(scope, [RUN]);
    expect([...current].sort()).toEqual(
      [`${RUN}|cd0`, `${RUN}|cd3`, `${RUN}|cd6`].sort(),
    );
  });

  it('listRuns takes the newest calculation digest per run across calculation pages', async () => {
    const t = db.__tables;
    t.payroll_calculations.length = 0;
    t.payroll_runs.length = 0;
    const runs = ['ra', 'rb', 'rc'];
    runs.forEach((id, n) =>
      t.payroll_runs.push({
        id,
        tenant_id: T,
        organization_id: O,
        seq: BigInt(n + 10),
        period_start: new Date('2026-01-01'),
        period_end: new Date('2026-01-31'),
        version: 1,
        parent_run_id: null,
        status: 'draft',
        cohort_digest: 'cd',
        member_count: 1,
        currency: 'KES',
      }),
    );
    // 7 calculations over three runs: more than a page; latest version wins
    const calcs = [
      ['ra', 1],
      ['ra', 2],
      ['rb', 1],
      ['rb', 2],
      ['rb', 3],
      ['rc', 1],
      ['rc', 2],
    ] as const;
    t.payroll_calculations.push(
      ...shuffled(
        calcs.map(([run, version]) => ({
          id: `${run}-c${version}`,
          tenant_id: T,
          organization_id: O,
          run_id: run,
          version,
          content_digest: `${run}-d${version}`,
        })),
      ),
    );
    const repo = new PayrollRunRepository(
      db as unknown as PrismaService,
      {
        __vault: true,
      } as any,
    );
    const list = await repo.listRuns(
      { tenantId: T, organizationIds: [O] },
      { before: null, limit: 10 },
    );
    const byRun = Object.fromEntries(
      list.map((r) => [r.runId, r.calculationDigest]),
    );
    expect(byRun).toMatchObject({
      ra: 'ra-d2',
      rb: 'rb-d3',
      rc: 'rc-d2',
    });
  });
});

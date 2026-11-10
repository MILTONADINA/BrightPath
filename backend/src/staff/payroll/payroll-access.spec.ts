import {
  assertFreshStepUp,
  canReadOwnPayslip,
  canReconcileInstruction,
  canUseCapabilityAfterExit,
  PAYROLL_STEP_UP_MAX_AGE_MS,
  withinPrincipalLimit,
} from './payroll-access';
import {
  PAYROLL_AGGREGATE_READ,
  payrollAggregate,
  payrollLogFields,
  PayrollLogEvent,
  redactForLog,
} from './payroll-privacy';
import { PayrollLine } from './payroll-calculation';

const exited = { organizationId: 'school-a', exitedAt: '2026-02-01' };
const active = { organizationId: 'school-a', exitedAt: null };

describe('payroll access, recovery and privacy', () => {
  it('FR-018: restricted recovery authority survives staff exit and still reconciles an initiated payment', () => {
    const grant = {
      principalId: 'fin-1',
      capability: 'payroll.reconcile',
      organizationId: 'school-a',
      restrictedRecovery: true,
    };
    expect(
      canReconcileInstruction({
        grant,
        instruction: { organizationId: 'school-a', initiated: true },
        staff: exited,
      }),
    ).toBe(true);
    expect(canUseCapabilityAfterExit(exited)).toBe(false);
  });

  it('FR-018: restricted recovery never covers an instruction that was not initiated or another school', () => {
    const grant = {
      principalId: 'fin-1',
      capability: 'payroll.reconcile',
      organizationId: 'school-a',
      restrictedRecovery: true,
    };
    expect(
      canReconcileInstruction({
        grant,
        instruction: { organizationId: 'school-a', initiated: false },
        staff: exited,
      }),
    ).toBe(false);
    expect(
      canReconcileInstruction({
        grant,
        instruction: { organizationId: 'school-b', initiated: true },
        staff: exited,
      }),
    ).toBe(false);
  });

  it('FR-018: an ordinary, non-restricted reconcile grant is fenced by staff exit', () => {
    const grant = {
      principalId: 'fin-1',
      capability: 'payroll.reconcile',
      organizationId: 'school-a',
      restrictedRecovery: false,
    };
    expect(
      canReconcileInstruction({
        grant,
        instruction: { organizationId: 'school-a', initiated: true },
        staff: exited,
      }),
    ).toBe(false);
    expect(
      canReconcileInstruction({
        grant,
        instruction: { organizationId: 'school-a', initiated: true },
        staff: active,
      }),
    ).toBe(false);
  });

  it('FR-023: an employee reads only their own payslip; the relationship, not rank, decides', () => {
    expect(
      canReadOwnPayslip({
        viewerEmployeeId: 'emp-a',
        payslipEmployeeId: 'emp-a',
      }),
    ).toBe(true);
    expect(
      canReadOwnPayslip({
        viewerEmployeeId: 'emp-b',
        payslipEmployeeId: 'emp-a',
      }),
    ).toBe(false);
    expect(
      canReadOwnPayslip({ viewerEmployeeId: null, payslipEmployeeId: 'emp-a' }),
    ).toBe(false);
  });

  it('FR-032: approval, export and initiation need a step-up authentication within 15 minutes', () => {
    expect(PAYROLL_STEP_UP_MAX_AGE_MS).toBe(15 * 60 * 1000);
    expect(
      assertFreshStepUp({
        authenticatedAt: '2026-03-01T10:00:00Z',
        now: '2026-03-01T10:10:00Z',
      }),
    ).toEqual({ ok: true });
    expect(
      assertFreshStepUp({
        authenticatedAt: '2026-03-01T10:00:00Z',
        now: '2026-03-01T10:20:00Z',
      }),
    ).toEqual({
      ok: false,
      code: 'payroll.step_up_required',
    });
    expect(
      assertFreshStepUp({ authenticatedAt: null, now: '2026-03-01T10:20:00Z' }),
    ).toEqual({
      ok: false,
      code: 'payroll.step_up_required',
    });
  });

  it('FR-032: per-principal payroll limits (10 approvals, 10 exports, 5 initiations per hour) are enforced', () => {
    expect(withinPrincipalLimit('approve', 9)).toBe(true);
    expect(withinPrincipalLimit('approve', 10)).toBe(false);
    expect(withinPrincipalLimit('export', 10)).toBe(false);
    expect(withinPrincipalLimit('initiate', 5)).toBe(false);
  });
});

const lines: PayrollLine[] = [
  {
    employeeId: 'emp-a',
    kind: 'NET',
    amount: '895.00',
    currency: 'USD',
    ruleId: null,
    sourceRef: 'x',
  },
  {
    employeeId: 'emp-b',
    kind: 'NET',
    amount: '450.00',
    currency: 'USD',
    ruleId: null,
    sourceRef: 'y',
  },
  {
    employeeId: 'emp-c',
    kind: 'NET',
    amount: '300.00',
    currency: 'USD',
    ruleId: null,
    sourceRef: 'z',
  },
];

describe('payroll privacy (aggregates, logs and scope)', () => {
  const requester = {
    tenantId: 't1',
    organizationId: 'school-a',
    purpose: 'payroll',
    capabilities: [PAYROLL_AGGREGATE_READ],
  };
  const run = { tenantId: 't1', organizationId: 'school-a' };

  it('FR-028: an aggregate from another tenant, school or purpose is denied', () => {
    expect(
      payrollAggregate({
        requester: { ...requester, tenantId: 't2' },
        run,
        lines,
        minCohortSize: 2,
      }),
    ).toEqual({ status: 'DENIED' });
    expect(
      payrollAggregate({
        requester: { ...requester, organizationId: 'school-b' },
        run,
        lines,
        minCohortSize: 2,
      }),
    ).toEqual({ status: 'DENIED' });
    expect(
      payrollAggregate({
        requester: { ...requester, purpose: 'reporting' },
        run,
        lines,
        minCohortSize: 2,
      }),
    ).toEqual({ status: 'DENIED' });
  });

  it('FR-028: a small cohort is suppressed and no individual amount is disclosed', () => {
    const outcome = payrollAggregate({
      requester,
      run,
      lines: lines.slice(0, 2),
      minCohortSize: 3,
    });
    expect(outcome).toEqual({ status: 'SUPPRESSED', reason: 'SMALL_COHORT' });
  });

  it('FR-028: without an approved disclosure threshold the aggregate refuses rather than defaulting', () => {
    expect(
      payrollAggregate({ requester, run, lines, minCohortSize: undefined }),
    ).toEqual({
      status: 'REFUSED',
      code: 'payroll.disclosure_rule_missing',
    });
  });

  it('FR-028: a sufficient cohort returns per-currency totals as exact strings only', () => {
    const outcome = payrollAggregate({
      requester,
      run,
      lines,
      minCohortSize: 3,
    });
    expect(outcome).toEqual({
      status: 'OK',
      totals: { USD: '1645.00' },
      employeeCount: 3,
    });
  });

  it('FR-027: logs and analytics carry no compensation, bank or tax values', () => {
    const payload = {
      runId: 'run-1',
      gross: '1000.00',
      net_amount: '895.00',
      payee_account: '1234567890',
      tax_pin: 'A000111222B',
      nested: { deduction: '5.00', safe: 'ok' },
    };
    const text = JSON.stringify(redactForLog(payload));
    for (const secret of [
      '1000.00',
      '895.00',
      '1234567890',
      'A000111222B',
      '"5.00"',
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain('"safe":"ok"');
  });

  it('FR-027: the payroll log event carries only operation, run id, outcome and correlation id', () => {
    const event: PayrollLogEvent & { net: string } = {
      operation: 'payroll.calculate',
      runId: 'run-1',
      outcome: 'REFUSED',
      correlationId: 'c-1',
      net: '895.00',
    };
    const fields = payrollLogFields(event);
    expect(Object.keys(fields).sort()).toEqual([
      'correlationId',
      'operation',
      'outcome',
      'runId',
    ]);
  });
});

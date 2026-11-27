import { approveRun, PayrollRunRef } from './payroll-approval';
import { PayrollLine } from './payroll-calculation';
import {
  payslipFor,
  generateBankExport,
  retrieveBankExport,
  PayeeProjection,
} from './payroll-documents';
import { derivePaymentState, PaymentLedger } from './payroll-payment';

const run: PayrollRunRef & { currency: string } = {
  id: 'run-1',
  version: 1,
  cohortDigest: 'sha256:cohort-1',
  calculationDigest: 'sha256:calc-1',
  currency: 'USD',
};

const lines: PayrollLine[] = [
  {
    employeeId: 'emp-a',
    kind: 'EARNING',
    amount: '1000.00',
    currency: 'USD',
    ruleId: null,
    sourceRef: 'member:emp-a:base',
  },
  {
    employeeId: 'emp-a',
    kind: 'NET',
    amount: '895.00',
    currency: 'USD',
    ruleId: null,
    sourceRef: 'member:emp-a:net',
  },
  {
    employeeId: 'emp-b',
    kind: 'EARNING',
    amount: '500.00',
    currency: 'USD',
    ruleId: null,
    sourceRef: 'member:emp-b:base',
  },
  {
    employeeId: 'emp-b',
    kind: 'NET',
    amount: '450.00',
    currency: 'USD',
    ruleId: null,
    sourceRef: 'member:emp-b:net',
  },
];

const approvedRun = () => {
  const outcome = approveRun(
    {
      run,
      preparerId: 'prep',
      approverId: 'appr',
      approverCapabilities: ['payroll.approve'],
      policy: { separationOfDuties: true },
      approvedAt: '2026-03-31T10:00:00Z',
    },
    [],
  );
  if (!outcome.ok) throw new Error('expected approval');
  return outcome.approval;
};

const payees: PayeeProjection[] = [
  { employeeId: 'emp-a', payeeAccountId: 'pa-a', accountMask: '****1111' },
  { employeeId: 'emp-b', payeeAccountId: 'pa-b', accountMask: '****2222' },
];

describe('US-29.4: payroll documents are scoped, content-addressed and never a payment claim', () => {
  it('FR-003: bank export bytes bind the approved cohort and calculation and carry the protected payee projection', () => {
    const outcome = generateBankExport({
      run,
      approvals: [approvedRun()],
      netLines: lines,
      payees,
      members: ['emp-a', 'emp-b'],
    });
    if (!outcome.ok) throw new Error('expected export');
    expect(outcome.export.bytes).toContain('cohort=sha256:cohort-1');
    expect(outcome.export.bytes).toContain('calculation=sha256:calc-1');
    expect(outcome.export.bytes).toContain('emp-a,pa-a,****1111,USD,895.00');
    expect(outcome.export.bytes).toContain('emp-b,pa-b,****2222,USD,450.00');
    expect(outcome.export.employeeCount).toBe(2);
  });

  it('FR-003: producing the bank export does not mark any wage paid or prove acceptance', () => {
    const ledger: PaymentLedger = {
      instruction: {
        id: 'ins-a',
        employeeId: 'emp-a',
        amount: '895.00',
        currency: 'USD',
      },
      facts: [],
    };
    const before = JSON.stringify(ledger);
    const outcome = generateBankExport({
      run,
      approvals: [approvedRun()],
      netLines: lines,
      payees,
      members: ['emp-a', 'emp-b'],
    });
    expect(outcome.ok).toBe(true);
    expect(JSON.stringify(ledger)).toBe(before);
    expect(derivePaymentState(ledger)).toBe('INSTRUCTED');
    expect(derivePaymentState(ledger)).not.toBe('SETTLED');
  });

  it('FR-004: generation and retrieval are separate; retrieval re-authorizes the caller and object', () => {
    const generated = generateBankExport({
      run,
      approvals: [approvedRun()],
      netLines: lines,
      payees,
      members: ['emp-a', 'emp-b'],
    });
    if (!generated.ok) throw new Error('expected export');
    const stored = {
      runId: run.id,
      tenantId: 't1',
      organizationId: 'school-a',
      bytes: generated.export.bytes,
      contentDigest: generated.export.contentDigest,
    };
    expect(
      retrieveBankExport({
        stored,
        caller: {
          capabilities: ['payroll.export'],
          tenantId: 't1',
          organizationId: 'school-a',
        },
      }),
    ).toMatchObject({ ok: true });
    expect(
      retrieveBankExport({
        stored,
        caller: {
          capabilities: [],
          tenantId: 't1',
          organizationId: 'school-a',
        },
      }),
    ).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(
      retrieveBankExport({
        stored,
        caller: {
          capabilities: ['payroll.export'],
          tenantId: 't2',
          organizationId: 'school-a',
        },
      }),
    ).toEqual({ ok: false, code: 'NOT_FOUND' });
  });

  it('FR-004: regenerating an export from the same snapshot yields identical bytes and digest', () => {
    const one = generateBankExport({
      run,
      approvals: [approvedRun()],
      netLines: lines,
      payees,
      members: ['emp-a', 'emp-b'],
    });
    const two = generateBankExport({
      run,
      approvals: [approvedRun()],
      netLines: lines,
      payees,
      members: ['emp-a', 'emp-b'],
    });
    if (!one.ok || !two.ok) throw new Error('expected exports');
    expect(two.export.contentDigest).toBe(one.export.contentDigest);
    expect(two.export.bytes).toBe(one.export.bytes);
  });

  it('FR-009: only an approved snapshot produces an export; a stale or mixed-currency export is refused', () => {
    const stale = generateBankExport({
      run: { ...run, calculationDigest: 'sha256:other' },
      approvals: [approvedRun()],
      netLines: lines,
      payees,
      members: ['emp-a', 'emp-b'],
    });
    expect(stale).toEqual({ ok: false, code: 'payroll.approval_stale' });
    const mixed = generateBankExport({
      run,
      approvals: [approvedRun()],
      netLines: [
        ...lines,
        {
          employeeId: 'emp-a',
          kind: 'NET',
          amount: '1.00',
          currency: 'KES',
          ruleId: null,
          sourceRef: 'x',
        },
      ],
      payees,
      members: ['emp-a', 'emp-b'],
    });
    expect(mixed).toEqual({ ok: false, code: 'payroll.export_currency_mixed' });
    const unlisted = generateBankExport({
      run,
      approvals: [approvedRun()],
      netLines: [
        ...lines,
        {
          employeeId: 'emp-late',
          kind: 'NET',
          amount: '1.00',
          currency: 'USD',
          ruleId: null,
          sourceRef: 'x',
        },
      ],
      payees,
      members: ['emp-a', 'emp-b'],
    });
    expect(unlisted).toEqual({
      ok: false,
      code: 'payroll.export_unlisted_employee',
    });
  });

  it('FR-023: a payslip shows only the employee’s own lines, names currency and source version, and is content-addressed', () => {
    const slip = payslipFor({
      status: 'APPROVED',
      run,
      lines,
      employeeId: 'emp-a',
      viewer: { principalId: 'u-a', ownEmployeeId: 'emp-a', capabilities: [] },
    });
    if (!slip) throw new Error('expected payslip');
    expect(slip.lines.every((l) => l.sourceRef.includes('emp-a'))).toBe(true);
    expect(slip).toMatchObject({
      currency: 'USD',
      runVersion: 1,
      calculationDigest: 'sha256:calc-1',
    });
    expect(slip.contentDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('FR-023: an unrelated employee receives no payslip (non-disclosing) and an unapproved run yields none', () => {
    const unrelated = payslipFor({
      status: 'APPROVED',
      run,
      lines,
      employeeId: 'emp-a',
      viewer: { principalId: 'u-b', ownEmployeeId: 'emp-b', capabilities: [] },
    });
    expect(unrelated).toBeNull();
    const notApproved = payslipFor({
      status: 'CALCULATED',
      run,
      lines,
      employeeId: 'emp-a',
      viewer: { principalId: 'u-a', ownEmployeeId: 'emp-a', capabilities: [] },
    });
    expect(notApproved).toBeNull();
  });

  it('FR-024: approval alone does not expose a payslip to an unrelated employee, and a payslip never claims payment', () => {
    approvedRun();
    const unrelated = payslipFor({
      status: 'APPROVED',
      run,
      lines,
      employeeId: 'emp-a',
      viewer: { principalId: 'u-b', ownEmployeeId: 'emp-b', capabilities: [] },
    });
    expect(unrelated).toBeNull();
    const own = payslipFor({
      status: 'APPROVED',
      run,
      lines,
      employeeId: 'emp-a',
      viewer: { principalId: 'u-a', ownEmployeeId: 'emp-a', capabilities: [] },
    });
    if (!own) throw new Error('expected payslip');
    const text = JSON.stringify(own).toLowerCase();
    for (const claim of [
      'paid',
      'settled',
      'instructed',
      'bank_transfer',
      'accepted',
    ]) {
      expect(text).not.toContain(claim);
    }
  });
});

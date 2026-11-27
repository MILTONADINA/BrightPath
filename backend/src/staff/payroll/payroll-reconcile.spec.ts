import {
  assertPayrollEnabled,
  RELEASE_OPERATION_DISABLED,
} from './payroll-profile-gate';
import {
  appendPaymentFact,
  derivePaymentState,
  mayInstructAgain,
  PaymentFact,
  PaymentLedger,
} from './payroll-payment';

const auth = {
  authenticated: true,
  environment: 'SANDBOX' as const,
  evidenceRef: 'bank:stmt-9',
};

const indeterminate = (): PaymentLedger => {
  const ledger: PaymentLedger = {
    instruction: {
      id: 'ins-a',
      employeeId: 'emp-a',
      amount: '895.00',
      currency: 'USD',
    },
    facts: [],
  };
  const lost: PaymentFact = {
    id: 'lost-1',
    kind: 'INITIATION_LOST_RESPONSE',
    instructionId: 'ins-a',
    employeeId: 'emp-a',
    amount: '895.00',
    currency: 'USD',
    evidence: null,
  };
  const out = appendPaymentFact(ledger, lost, 'SANDBOX');
  if (!out.ok) throw new Error(out.code);
  return out.ledger;
};

describe('payroll payment reconciliation and profile gate', () => {
  it('FR-017: a timeout or late poll alone never authorizes repayment; the instruction stays indeterminate', () => {
    let ledger = indeterminate();
    const timeout: PaymentFact = {
      id: 'to-1',
      kind: 'STATUS_TIMEOUT',
      instructionId: 'ins-a',
      employeeId: 'emp-a',
      amount: '895.00',
      currency: 'USD',
      evidence: null,
    };
    const out = appendPaymentFact(ledger, timeout, 'SANDBOX');
    if (!out.ok) throw new Error(out.code);
    ledger = out.ledger;
    expect(derivePaymentState(ledger)).toBe('INDETERMINATE');
    expect(mayInstructAgain(derivePaymentState(ledger))).toBe(false);
  });

  it('FR-017: reconciliation to settled uses authenticated current evidence and only then closes the instruction', () => {
    const settled: PaymentFact = {
      id: 'rec-s',
      kind: 'SETTLEMENT',
      instructionId: 'ins-a',
      employeeId: 'emp-a',
      amount: '895.00',
      currency: 'USD',
      evidence: auth,
    };
    const out = appendPaymentFact(indeterminate(), settled, 'SANDBOX');
    if (!out.ok) throw new Error(out.code);
    expect(derivePaymentState(out.ledger)).toBe('SETTLED');
    expect(mayInstructAgain(derivePaymentState(out.ledger))).toBe(false);
  });

  it('FR-017: reconciliation with unauthenticated status is refused and the state stays indeterminate', () => {
    const unsigned: PaymentFact = {
      id: 'rec-u',
      kind: 'SETTLEMENT',
      instructionId: 'ins-a',
      employeeId: 'emp-a',
      amount: '895.00',
      currency: 'USD',
      evidence: { ...auth, authenticated: false },
    };
    const out = appendPaymentFact(indeterminate(), unsigned, 'SANDBOX');
    expect(out).toEqual({
      ok: false,
      code: 'payroll.provider_evidence_unauthenticated',
    });
  });

  it('FR-025: payroll is disabled by default and when the profile flag is absent', () => {
    expect(
      assertPayrollEnabled({
        payrollEnabled: undefined,
        approvedProfileRef: null,
      }),
    ).toEqual({
      ok: false,
      code: RELEASE_OPERATION_DISABLED,
    });
    expect(
      assertPayrollEnabled({ payrollEnabled: true, approvedProfileRef: null }),
    ).toEqual({
      ok: false,
      code: RELEASE_OPERATION_DISABLED,
    });
  });

  it('FR-025: an explicitly enabled, approved employer profile is the only path to payroll', () => {
    expect(
      assertPayrollEnabled({
        payrollEnabled: true,
        approvedProfileRef: 'profile:XX-2026',
      }),
    ).toEqual({ ok: true });
  });
});

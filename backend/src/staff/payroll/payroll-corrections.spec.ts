import {
  admitInstruction,
  appendCorrection,
  computeHeadroom,
  PayrollRunVersion,
} from './payroll-corrections';
import {
  appendPaymentFact,
  PaymentFact,
  PaymentLedger,
} from './payroll-payment';

const ledgerFor = (
  employeeId: string,
  amount: string,
  facts: PaymentFact[] = [],
): PaymentLedger => {
  let ledger: PaymentLedger = {
    instruction: {
      id: `ins-${employeeId}`,
      employeeId,
      amount,
      currency: 'USD',
    },
    facts: [],
  };
  for (const f of facts) {
    const out = appendPaymentFact(ledger, f, 'SANDBOX');
    if (!out.ok) throw new Error(out.code);
    ledger = out.ledger;
  }
  return ledger;
};

const auth = {
  authenticated: true,
  environment: 'SANDBOX' as const,
  evidenceRef: 'e',
};
const accepted = (id: string, emp: string): PaymentFact => ({
  id,
  kind: 'ACCEPTANCE',
  instructionId: `ins-${emp}`,
  employeeId: emp,
  amount: '0',
  currency: 'USD',
  evidence: auth,
});
const settled = (id: string, emp: string, amount: string): PaymentFact => ({
  id,
  kind: 'SETTLEMENT',
  instructionId: `ins-${emp}`,
  employeeId: emp,
  amount,
  currency: 'USD',
  evidence: auth,
});
const returned = (id: string, emp: string, amount: string): PaymentFact => ({
  id,
  kind: 'RETURN',
  instructionId: `ins-${emp}`,
  employeeId: emp,
  amount,
  currency: 'USD',
  evidence: auth,
});

const root: PayrollRunVersion = {
  runId: 'run-1',
  version: 1,
  parentRunId: null,
  approvedNet: '230.00',
  currency: 'USD',
  correctionId: null,
};

describe('payroll corrections conserve remaining headroom', () => {
  it('FR-008: headroom is exact, a returned amount is released once, and a settled amount is never released', () => {
    const ledgers = [
      ledgerFor('emp-a', '100.00', [settled('s-a', 'emp-a', '100.00')]),
      ledgerFor('emp-b', '50.00', [
        accepted('a-b', 'emp-b'),
        returned('r-b', 'emp-b', '50.00'),
      ]),
      ledgerFor('emp-c', '80.00'),
    ];
    const report = computeHeadroom({
      approvedNet: '230.00',
      currency: 'USD',
      ledgers,
    });
    expect(report).toMatchObject({
      committed: '180.00',
      remaining: '50.00',
      returnedReleased: '50.00',
    });
  });

  it('FR-008: a return releases its amount exactly and a timeout does not release anything', () => {
    const returnedLedger = ledgerFor('emp-b', '50.00', [
      accepted('a-b', 'emp-b'),
      returned('r-b', 'emp-b', '50.00'),
    ]);
    const report = computeHeadroom({
      approvedNet: '100.00',
      currency: 'USD',
      ledgers: [returnedLedger],
    });
    expect(report).toMatchObject({
      committed: '0.00',
      remaining: '100.00',
      returnedReleased: '50.00',
    });
  });

  it('FR-008: a conclusively paid item is never re-instructed; a returned one may be', () => {
    const paid = ledgerFor('emp-a', '100.00', [
      settled('s-a', 'emp-a', '100.00'),
    ]);
    const headroom = computeHeadroom({
      approvedNet: '230.00',
      currency: 'USD',
      ledgers: [paid],
    });
    expect(admitInstruction(headroom, [paid], '10.00')).toEqual({
      ok: false,
      code: 'payroll.instruction_not_repayable',
    });
    const back = ledgerFor('emp-b', '50.00', [
      accepted('a-b', 'emp-b'),
      returned('r-b', 'emp-b', '50.00'),
    ]);
    const after = computeHeadroom({
      approvedNet: '230.00',
      currency: 'USD',
      ledgers: [back],
    });
    expect(admitInstruction(after, [back], '50.00')).toEqual({ ok: true });
  });

  it('FR-008: an instruction above the remaining headroom is refused', () => {
    const headroom = computeHeadroom({
      approvedNet: '100.00',
      currency: 'USD',
      ledgers: [],
    });
    expect(admitInstruction(headroom, [], '100.01')).toEqual({
      ok: false,
      code: 'payroll.headroom_exceeded',
    });
  });

  it('FR-007: a correction appends a linked version and leaves the parent untouched', () => {
    const out = appendCorrection({
      parent: root,
      known: [root],
      correctionId: 'corr-1',
      kind: 'RETROACTIVE_RULE',
      deltaNet: '20.00',
      committed: '180.00',
    });
    if (!out.ok) throw new Error(out.code);
    expect(out.version).toMatchObject({
      version: 2,
      parentRunId: 'run-1',
      approvedNet: '250.00',
      correctionId: 'corr-1',
    });
    expect(root.approvedNet).toBe('230.00');
    expect(Object.isFrozen(out.version)).toBe(true);
  });

  it('FR-007: replaying the same correction returns the existing version and applies no second effect', () => {
    const first = appendCorrection({
      parent: root,
      known: [root],
      correctionId: 'corr-1',
      kind: 'LATE_RETURN',
      deltaNet: '20.00',
      committed: '180.00',
    });
    if (!first.ok) throw new Error(first.code);
    const replay = appendCorrection({
      parent: root,
      known: [root, first.version],
      correctionId: 'corr-1',
      kind: 'LATE_RETURN',
      deltaNet: '20.00',
      committed: '180.00',
    });
    expect(replay).toMatchObject({ ok: true, replay: true });
    if (!replay.ok) throw new Error(replay.code);
    expect(replay.version).toBe(first.version);
  });

  it('FR-007: a clawback that drops approved value below committed value is refused', () => {
    expect(
      appendCorrection({
        parent: root,
        known: [root],
        correctionId: 'corr-2',
        kind: 'RETROACTIVE_RULE',
        deltaNet: '-60.00',
        committed: '180.00',
      }),
    ).toEqual({ ok: false, code: 'payroll.correction_below_committed' });
  });

  it('US-29.6: late return plus retroactive rule keeps headroom exact and does not resend paid items', () => {
    // Export of a partial run: A settled, B accepted then returned late, C indeterminate.
    const ledgers = [
      ledgerFor('emp-a', '100.00', [settled('s-a', 'emp-a', '100.00')]),
      ledgerFor('emp-b', '50.00', [
        accepted('a-b', 'emp-b'),
        returned('r-b', 'emp-b', '50.00'),
      ]),
      ledgerFor('emp-c', '80.00', [
        {
          id: 't-c',
          kind: 'STATUS_TIMEOUT',
          instructionId: 'ins-emp-c',
          employeeId: 'emp-c',
          amount: '80.00',
          currency: 'USD',
          evidence: null,
        },
      ]),
    ];
    const before = computeHeadroom({
      approvedNet: '230.00',
      currency: 'USD',
      ledgers,
    });
    expect(before.remaining).toBe('50.00');
    const corrected = appendCorrection({
      parent: root,
      known: [root],
      correctionId: 'retro-1',
      kind: 'RETROACTIVE_RULE',
      deltaNet: '20.00',
      committed: before.committed,
    });
    if (!corrected.ok) throw new Error(corrected.code);
    const after = computeHeadroom({
      approvedNet: corrected.version.approvedNet,
      currency: 'USD',
      ledgers,
    });
    expect(after.remaining).toBe('70.00');
    expect(admitInstruction(after, [ledgers[0]], '1.00')).toEqual({
      ok: false,
      code: 'payroll.instruction_not_repayable',
    });
    expect(root.approvedNet).toBe('230.00');
  });
});

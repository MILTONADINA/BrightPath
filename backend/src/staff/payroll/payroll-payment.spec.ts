import {
  appendPaymentFact,
  derivePaymentState,
  employeeSafeRecovery,
  mayInstructAgain,
  PaymentFact,
  PaymentLedger,
} from './payroll-payment';
import { recordBatchAcceptance } from './payroll-batch-acceptance';

const instruction = (employeeId: string, amount = '895.00') => ({
  id: `ins-${employeeId}`,
  employeeId,
  amount,
  currency: 'USD',
});

const fresh = (employeeId: string, amount?: string): PaymentLedger => ({
  instruction: instruction(employeeId, amount),
  facts: [],
});

const evidence = (
  overrides: Partial<{
    authenticated: boolean;
    environment: 'SANDBOX' | 'LIVE';
  }> = {},
) => ({
  authenticated: true,
  environment: 'SANDBOX' as const,
  evidenceRef: 'provider:evt-1',
  ...overrides,
});

const fact = (
  id: string,
  kind: PaymentFact['kind'],
  employeeId: string,
  extra: Partial<PaymentFact> = {},
): PaymentFact => ({
  id,
  kind,
  instructionId: `ins-${employeeId}`,
  employeeId,
  amount: '895.00',
  currency: 'USD',
  evidence: null,
  ...extra,
});

const apply = (ledger: PaymentLedger, f: PaymentFact) => {
  const out = appendPaymentFact(ledger, f, 'SANDBOX');
  if (!out.ok) throw new Error(`expected append, got ${out.code}`);
  return out.ledger;
};

describe('US-29.5: payroll payment facts are distinct, authenticated and append-only', () => {
  it('FR-016: a lost initiation response keeps one intent and an indeterminate state and cannot be repaid', () => {
    let ledger = fresh('emp-a');
    ledger = apply(ledger, fact('att-1', 'INITIATION_ATTEMPT', 'emp-a'));
    ledger = apply(ledger, fact('lost-1', 'INITIATION_LOST_RESPONSE', 'emp-a'));
    expect(derivePaymentState(ledger)).toBe('INDETERMINATE');
    expect(mayInstructAgain('INDETERMINATE')).toBe(false);
    // The retried attempt carries the same fact id, so it applies no second effect.
    const replay = appendPaymentFact(
      ledger,
      fact('att-1', 'INITIATION_ATTEMPT', 'emp-a'),
      'SANDBOX',
    );
    expect(replay).toMatchObject({ ok: true, replay: true });
    expect(
      ledger.facts.filter((f) => f.kind === 'INITIATION_ATTEMPT'),
    ).toHaveLength(1);
  });

  it('FR-019: a return is a new fact that keeps the original initiation and settlement history', () => {
    let ledger = fresh('emp-a');
    ledger = apply(ledger, fact('att-1', 'INITIATION_ATTEMPT', 'emp-a'));
    ledger = apply(
      ledger,
      fact('acc-1', 'ACCEPTANCE', 'emp-a', { evidence: evidence() }),
    );
    ledger = apply(
      ledger,
      fact('set-1', 'SETTLEMENT', 'emp-a', { evidence: evidence() }),
    );
    ledger = apply(
      ledger,
      fact('ret-1', 'RETURN', 'emp-a', { evidence: evidence() }),
    );
    expect(derivePaymentState(ledger)).toBe('RETURNED');
    expect(ledger.facts.map((f) => f.id)).toEqual([
      'att-1',
      'acc-1',
      'set-1',
      'ret-1',
    ]);
  });

  it('FR-019: a return replayed with the same id does not release value twice and never charges another payee', () => {
    let ledger = fresh('emp-a');
    ledger = apply(
      ledger,
      fact('acc-1', 'ACCEPTANCE', 'emp-a', { evidence: evidence() }),
    );
    ledger = apply(
      ledger,
      fact('ret-1', 'RETURN', 'emp-a', { evidence: evidence() }),
    );
    const replay = appendPaymentFact(
      ledger,
      fact('ret-1', 'RETURN', 'emp-a', { evidence: evidence() }),
      'SANDBOX',
    );
    expect(replay).toMatchObject({ ok: true, replay: true });
    if (!replay.ok) throw new Error('expected replay');
    expect(replay.ledger.facts).toHaveLength(2);
    const other = appendPaymentFact(
      ledger,
      fact('ret-x', 'RETURN', 'emp-b', { evidence: evidence() }),
      'SANDBOX',
    );
    expect(other).toEqual({ ok: false, code: 'payroll.fact_scope_mismatch' });
  });

  it('FR-020: a returned instruction triggers the employee-safe recovery for that employee only', () => {
    let ledger = fresh('emp-a');
    ledger = apply(
      ledger,
      fact('acc-1', 'ACCEPTANCE', 'emp-a', { evidence: evidence() }),
    );
    ledger = apply(
      ledger,
      fact('ret-1', 'RETURN', 'emp-a', { evidence: evidence() }),
    );
    expect(employeeSafeRecovery(ledger)).toEqual({
      action: 'EMPLOYEE_SAFE_RECOVERY',
      employeeId: 'emp-a',
      instructionId: 'ins-emp-a',
    });
    expect(employeeSafeRecovery(fresh('emp-b'))).toBeNull();
  });

  it('FR-021: settlement is recorded per employee and batch acceptance never marks every employee paid', () => {
    const ledgers = [fresh('emp-a'), fresh('emp-b')];
    const batch = recordBatchAcceptance(
      ledgers,
      { batchId: 'batch-1', evidence: evidence() },
      'SANDBOX',
    );
    if (!batch.ok) throw new Error('expected batch');
    expect(batch.ledgers.map(derivePaymentState)).toEqual([
      'ACCEPTED',
      'ACCEPTED',
    ]);
    expect(batch.ledgers.map(derivePaymentState)).not.toContain('SETTLED');
    const settledA = apply(
      batch.ledgers[0],
      fact('set-a', 'SETTLEMENT', 'emp-a', { evidence: evidence() }),
    );
    expect(derivePaymentState(settledA)).toBe('SETTLED');
    expect(derivePaymentState(batch.ledgers[1])).toBe('ACCEPTED');
  });

  it('FR-022: a wrong-currency settlement stays attributable to one employee and unresolved', () => {
    const ledger = apply(
      fresh('emp-a'),
      fact('set-x', 'SETTLEMENT', 'emp-a', {
        currency: 'KES',
        evidence: evidence(),
      }),
    );
    expect(derivePaymentState(ledger)).toBe('UNRESOLVED');
    expect(ledger.instruction.employeeId).toBe('emp-a');
  });

  it('FR-022: a contradictory settlement after a return stays unresolved rather than settled', () => {
    let ledger = apply(
      fresh('emp-a'),
      fact('ret-1', 'RETURN', 'emp-a', { evidence: evidence() }),
    );
    ledger = apply(
      ledger,
      fact('set-1', 'SETTLEMENT', 'emp-a', { evidence: evidence() }),
    );
    expect(derivePaymentState(ledger)).toBe('UNRESOLVED');
  });

  it('FR-029: an unsigned callback, a file-upload response or the wrong environment cannot mark acceptance', () => {
    const unsigned = appendPaymentFact(
      fresh('emp-a'),
      fact('acc-u', 'ACCEPTANCE', 'emp-a', {
        evidence: evidence({ authenticated: false }),
      }),
      'SANDBOX',
    );
    expect(unsigned).toEqual({
      ok: false,
      code: 'payroll.provider_evidence_unauthenticated',
    });
    const noEvidence = appendPaymentFact(
      fresh('emp-a'),
      fact('acc-n', 'ACCEPTANCE', 'emp-a'),
      'SANDBOX',
    );
    expect(noEvidence).toEqual({
      ok: false,
      code: 'payroll.provider_evidence_unauthenticated',
    });
    const live = appendPaymentFact(
      fresh('emp-a'),
      fact('acc-l', 'ACCEPTANCE', 'emp-a', {
        evidence: evidence({ environment: 'LIVE' }),
      }),
      'SANDBOX',
    );
    expect(live).toEqual({
      ok: false,
      code: 'payroll.provider_evidence_wrong_environment',
    });
  });

  it('FR-030: accepted instructions stay distinct from settled value', () => {
    const batch = recordBatchAcceptance(
      [fresh('emp-a')],
      { batchId: 'b', evidence: evidence() },
      'SANDBOX',
    );
    if (!batch.ok) throw new Error('expected batch');
    expect(derivePaymentState(batch.ledgers[0])).toBe('ACCEPTED');
    expect(batch.ledgers[0].facts.some((f) => f.kind === 'SETTLEMENT')).toBe(
      false,
    );
  });

  it('FR-016: a timeout on a status poll moves an accepted instruction to indeterminate, never to settled or repayable', () => {
    let ledger = apply(
      fresh('emp-a'),
      fact('acc-1', 'ACCEPTANCE', 'emp-a', { evidence: evidence() }),
    );
    ledger = apply(ledger, fact('to-1', 'STATUS_TIMEOUT', 'emp-a'));
    expect(derivePaymentState(ledger)).toBe('INDETERMINATE');
    expect(mayInstructAgain(derivePaymentState(ledger))).toBe(false);
  });

  it('FR-019: the input ledger is never mutated by an append', () => {
    const ledger = fresh('emp-a');
    const next = apply(ledger, fact('att-1', 'INITIATION_ATTEMPT', 'emp-a'));
    expect(ledger.facts).toHaveLength(0);
    expect(next.facts).toHaveLength(1);
    expect(Object.isFrozen(next.facts)).toBe(true);
  });
});

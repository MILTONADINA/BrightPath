/**
 * Payment instruction facts (FR-016, FR-019, FR-021, FR-022, FR-029, FR-030).
 * Each employee's instruction is an append-only ledger of facts. Acceptance,
 * settlement and return are recorded only from authenticated evidence bound to
 * the expected environment. Derived state is computed from the ledger; no
 * fact is edited and no export or batch acceptance can mark a wage paid.
 */
export const PAYROLL_EVIDENCE_UNAUTHENTICATED =
  'payroll.provider_evidence_unauthenticated';
export const PAYROLL_EVIDENCE_WRONG_ENVIRONMENT =
  'payroll.provider_evidence_wrong_environment';

export type PaymentState =
  | 'INSTRUCTED'
  | 'INDETERMINATE'
  | 'ACCEPTED'
  | 'SETTLED'
  | 'RETURNED'
  | 'UNRESOLVED';

export type PaymentFactKind =
  | 'INITIATION_ATTEMPT'
  | 'INITIATION_LOST_RESPONSE'
  | 'STATUS_TIMEOUT'
  | 'ACCEPTANCE'
  | 'SETTLEMENT'
  | 'RETURN';

export interface ProviderEvidence {
  authenticated: boolean;
  environment: 'SANDBOX' | 'LIVE';
  evidenceRef: string;
}

export interface PaymentFact {
  /** Replay key: the same id is applied once (conservation on replay). */
  readonly id: string;
  readonly kind: PaymentFactKind;
  readonly instructionId: string;
  readonly employeeId: string;
  readonly amount: string;
  readonly currency: string;
  readonly evidence: ProviderEvidence | null;
}

export interface PaymentInstruction {
  readonly id: string;
  readonly employeeId: string;
  readonly amount: string;
  readonly currency: string;
}

export interface PaymentLedger {
  readonly instruction: PaymentInstruction;
  readonly facts: readonly PaymentFact[];
}

export type AppendOutcome =
  | { ok: true; ledger: PaymentLedger; replay: boolean }
  | { ok: false; code: string };

const EVIDENCE_KINDS: readonly PaymentFactKind[] = [
  'ACCEPTANCE',
  'SETTLEMENT',
  'RETURN',
];

/**
 * Append a fact. Returns a new ledger; the input ledger is never mutated.
 * `expectedEnvironment` binds evidence to the admitted provider environment.
 */
export function appendPaymentFact(
  ledger: PaymentLedger,
  fact: PaymentFact,
  expectedEnvironment: 'SANDBOX' | 'LIVE',
): AppendOutcome {
  if (
    fact.instructionId !== ledger.instruction.id ||
    fact.employeeId !== ledger.instruction.employeeId
  ) {
    return { ok: false, code: 'payroll.fact_scope_mismatch' };
  }
  if (ledger.facts.some((f) => f.id === fact.id)) {
    return { ok: true, ledger, replay: true };
  }
  if (EVIDENCE_KINDS.includes(fact.kind)) {
    if (!fact.evidence || !fact.evidence.authenticated) {
      return { ok: false, code: PAYROLL_EVIDENCE_UNAUTHENTICATED };
    }
    if (fact.evidence.environment !== expectedEnvironment) {
      return { ok: false, code: PAYROLL_EVIDENCE_WRONG_ENVIRONMENT };
    }
  }
  return {
    ok: true,
    replay: false,
    ledger: Object.freeze({
      instruction: ledger.instruction,
      facts: Object.freeze([...ledger.facts, fact]),
    }),
  };
}

/** Derive the state from the append-only history, latest meaningful fact wins. */
export function derivePaymentState(ledger: PaymentLedger): PaymentState {
  return ledger.facts.reduce<PaymentState>(
    (state, fact) => nextPaymentState(state, fact, ledger.instruction),
    'INSTRUCTED',
  );
}

function nextPaymentState(
  state: PaymentState,
  fact: PaymentFact,
  instruction: PaymentInstruction,
): PaymentState {
  // Contradictions stay unresolved: no later fact may silently settle or return them.
  if (state === 'UNRESOLVED') return 'UNRESOLVED';
  const exact =
    fact.amount === instruction.amount &&
    fact.currency === instruction.currency;
  switch (fact.kind) {
    case 'INITIATION_ATTEMPT':
      return state;
    case 'INITIATION_LOST_RESPONSE':
    case 'STATUS_TIMEOUT':
      return state === 'INSTRUCTED' || state === 'ACCEPTED'
        ? 'INDETERMINATE'
        : state;
    case 'ACCEPTANCE':
      return state === 'INSTRUCTED' || state === 'INDETERMINATE'
        ? 'ACCEPTED'
        : state;
    case 'SETTLEMENT':
      // A second settlement (duplicate or contradictory) is never folded into the first (FR-022).
      if (state === 'RETURNED' || state === 'SETTLED') return 'UNRESOLVED';
      return exact ? 'SETTLED' : 'UNRESOLVED';
    case 'RETURN':
      return state === 'SETTLED' ||
        state === 'ACCEPTED' ||
        state === 'INDETERMINATE'
        ? 'RETURNED'
        : 'UNRESOLVED';
  }
}

/** Only a returned instruction may be re-instructed (no blind repayment). */
export function mayInstructAgain(state: PaymentState): boolean {
  return state === 'RETURNED';
}

/** FR-020: a return triggers the declared employee-safe recovery, never a repayment. */
export function employeeSafeRecovery(ledger: PaymentLedger): {
  action: 'EMPLOYEE_SAFE_RECOVERY';
  employeeId: string;
  instructionId: string;
} | null {
  if (derivePaymentState(ledger) !== 'RETURNED') return null;
  return {
    action: 'EMPLOYEE_SAFE_RECOVERY',
    employeeId: ledger.instruction.employeeId,
    instructionId: ledger.instruction.id,
  };
}

/**
 * Batch acceptance records one ACCEPTED fact per listed instruction, from
 * authenticated evidence. It never produces a SETTLED fact (FR-029, FR-030).
 */
export function recordBatchAcceptance(
  ledgers: readonly PaymentLedger[],
  input: { batchId: string; evidence: ProviderEvidence },
  expectedEnvironment: 'SANDBOX' | 'LIVE',
): { ok: true; ledgers: PaymentLedger[] } | { ok: false; code: string } {
  const out: PaymentLedger[] = [];
  for (const ledger of ledgers) {
    const next = appendPaymentFact(
      ledger,
      {
        id: `${input.batchId}:accept:${ledger.instruction.id}`,
        kind: 'ACCEPTANCE',
        instructionId: ledger.instruction.id,
        employeeId: ledger.instruction.employeeId,
        amount: ledger.instruction.amount,
        currency: ledger.instruction.currency,
        evidence: input.evidence,
      },
      expectedEnvironment,
    );
    if (!next.ok) return next;
    out.push(next.ledger);
  }
  return { ok: true, ledgers: out };
}

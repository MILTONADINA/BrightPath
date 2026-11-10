/**
 * Batch acceptance (FR-022, FR-029, FR-030, FR-009). Acceptance is recorded
 * per instruction from authenticated evidence. A partial acknowledgement accepts
 * only the listed instructions; the others get an indeterminate fact.
 */
import {
  appendPaymentFact,
  PaymentFact,
  PaymentLedger,
  ProviderEvidence,
} from './payroll-payment';

export const PAYROLL_BATCH_ACK_UNKNOWN_INSTRUCTION =
  'payroll.batch_ack_unknown_instruction';

/**
 * Batch acceptance records one ACCEPTED fact per listed instruction, from
 * authenticated evidence. It never produces a SETTLED fact (FR-029, FR-030).
 */
export function recordBatchAcceptance(
  ledgers: readonly PaymentLedger[],
  input: {
    batchId: string;
    evidence: ProviderEvidence;
    acceptedInstructionIds?: readonly string[];
  },
  expectedEnvironment: 'SANDBOX' | 'LIVE',
): { ok: true; ledgers: PaymentLedger[] } | { ok: false; code: string } {
  const known = new Set(ledgers.map((l) => l.instruction.id));
  const listed = input.acceptedInstructionIds;
  if (listed?.some((id) => !known.has(id))) {
    return { ok: false, code: PAYROLL_BATCH_ACK_UNKNOWN_INSTRUCTION };
  }
  const out: PaymentLedger[] = [];
  for (const ledger of ledgers) {
    const { instruction } = ledger;
    const omitted = listed !== undefined && !listed.includes(instruction.id);
    // FR-009: an instruction a partial acknowledgement omits stays indeterminate.
    const fact: PaymentFact = omitted
      ? {
          id: `${input.batchId}:omit:${instruction.id}`,
          kind: 'BATCH_OMITTED',
          instructionId: instruction.id,
          employeeId: instruction.employeeId,
          amount: instruction.amount,
          currency: instruction.currency,
          evidence: null,
        }
      : {
          id: `${input.batchId}:accept:${instruction.id}`,
          kind: 'ACCEPTANCE',
          instructionId: instruction.id,
          employeeId: instruction.employeeId,
          amount: instruction.amount,
          currency: instruction.currency,
          evidence: input.evidence,
        };
    const next = appendPaymentFact(ledger, fact, expectedEnvironment);
    if (!next.ok) return next;
    out.push(next.ledger);
  }
  return { ok: true, ledgers: out };
}

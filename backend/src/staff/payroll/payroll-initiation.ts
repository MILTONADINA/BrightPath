import { randomUUID } from 'crypto';
import {
  appendPaymentFact,
  PaymentFact,
  PaymentLedger,
} from './payroll-payment';
import {
  PayrollInitiationAdapter,
  PayrollInitiationOutcome,
} from './payroll-initiation.adapter';

/** Server-issued provider effect identity for one instruction (FR-016). */
export function issueEffectId(): string {
  return randomUUID();
}

const INITIATION_FACT_KINDS = [
  'INITIATION_ATTEMPT',
  'INITIATION_LOST_RESPONSE',
];

/**
 * ZERO_OR_ONE (FR-016): an instruction reaches the provider at most once. Any
 * recorded attempt or lost response ends the effect; the ledger is returned
 * unchanged, so a retry never creates a second wage payment. A lost response
 * is recorded as INDETERMINATE and is resolved only by reconciliation (FR-017).
 */
export function attemptInitiation(
  ledger: PaymentLedger,
  adapter: PayrollInitiationAdapter,
  expectedEnvironment: 'SANDBOX' | 'LIVE',
): PaymentLedger {
  if (ledger.facts.some((f) => INITIATION_FACT_KINDS.includes(f.kind))) {
    return ledger;
  }
  const effectId = ledger.instruction.effectId;
  let outcome: PayrollInitiationOutcome;
  try {
    outcome = adapter.initiate({
      effectId,
      instructionId: ledger.instruction.id,
      amount: ledger.instruction.amount,
      currency: ledger.instruction.currency,
    });
  } catch {
    outcome = { status: 'NO_RESPONSE' };
  }
  const accepted = outcome.status === 'ACCEPTED_FOR_PROCESSING';
  const fact: PaymentFact = {
    id: `effect:${effectId}:initiation`,
    kind: accepted ? 'INITIATION_ATTEMPT' : 'INITIATION_LOST_RESPONSE',
    instructionId: ledger.instruction.id,
    employeeId: ledger.instruction.employeeId,
    amount: ledger.instruction.amount,
    currency: ledger.instruction.currency,
    evidence: null,
  };
  const appended = appendPaymentFact(ledger, fact, expectedEnvironment);
  return appended.ok ? appended.ledger : ledger;
}

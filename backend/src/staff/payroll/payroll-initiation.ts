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

/** Replay key of the single provider outcome fact for one instruction. */
export function initiationOutcomeFactId(effectId: string): string {
  return `effect:${effectId}:initiation`;
}

/** True once the provider outcome (accepted or lost) is recorded. */
export function hasInitiationOutcome(ledger: PaymentLedger): boolean {
  const id = initiationOutcomeFactId(ledger.instruction.effectId);
  return ledger.facts.some((f) => f.id === id);
}

/**
 * The durable pre-attempt fact (feature 29 audit events: "instruction
 * initiation (pre-attempt durable before any provider request)"). It changes
 * no payment state; it records that a provider request may follow.
 */
export function recordPreAttempt(
  ledger: PaymentLedger,
  expectedEnvironment: 'SANDBOX' | 'LIVE',
): PaymentLedger {
  const fact: PaymentFact = {
    id: `effect:${ledger.instruction.effectId}:pre-attempt`,
    kind: 'INITIATION_ATTEMPT',
    instructionId: ledger.instruction.id,
    employeeId: ledger.instruction.employeeId,
    amount: ledger.instruction.amount,
    currency: ledger.instruction.currency,
    evidence: null,
  };
  const appended = appendPaymentFact(ledger, fact, expectedEnvironment);
  return appended.ok ? appended.ledger : ledger;
}

/**
 * ZERO_OR_ONE (FR-016): an instruction reaches the provider at most once. Any
 * recorded outcome (accepted or lost) ends the effect; the ledger is returned
 * unchanged, so a retry never creates a second wage payment. A lost response
 * is recorded as INDETERMINATE and is resolved only by reconciliation (FR-017).
 */
export function attemptInitiation(
  ledger: PaymentLedger,
  adapter: PayrollInitiationAdapter,
  expectedEnvironment: 'SANDBOX' | 'LIVE',
): PaymentLedger {
  if (hasInitiationOutcome(ledger)) return ledger;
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
    id: initiationOutcomeFactId(effectId),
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

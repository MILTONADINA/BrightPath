import {
  appendPaymentFact,
  type PaymentFact,
  type PaymentLedger,
} from './payroll-payment';
import { attemptInitiation, issueEffectId } from './payroll-initiation';
import type { PayrollInitiationAdapter } from './payroll-initiation.adapter';
import type {
  PayrollSandboxStore,
  StoredPayrollRun,
} from './payroll-run-context';

const INITIATION_OUTCOMES = ['INITIATION_ATTEMPT', 'INITIATION_LOST_RESPONSE'];

function hasInitiationOutcome(ledger: PaymentLedger): boolean {
  return ledger.facts.some((f) => INITIATION_OUTCOMES.includes(f.kind));
}

/** Per-employee instructions for the NET lines not yet instructed. */
export function newInstructionLedgers(run: StoredPayrollRun): PaymentLedger[] {
  const known = new Set(run.ledgers.map((l) => l.instruction.id));
  return (run.calculation?.lines ?? [])
    .filter((l) => l.kind === 'NET')
    .map((l) => ({
      instruction: {
        id: `${run.id}:${l.employeeId}`,
        effectId: issueEffectId(),
        employeeId: l.employeeId,
        amount: l.amount,
        currency: l.currency,
      },
      facts: [],
    }))
    .filter((l) => !known.has(l.instruction.id));
}

/**
 * Two-phase ZERO_OR_ONE initiation (FR-016). Phase 1 durably records every new
 * instruction with its server-issued effect id and the batch intent before any
 * provider request. Phase 2 calls the provider only for instructions this
 * request created in phase 1. An instruction that was recorded earlier but has
 * no initiation outcome (a crash or lost write between the phases) is never
 * re-sent: it is recorded as a lost response and resolved only by
 * reconciliation (FR-017).
 */
export async function initiateRun(input: {
  store: PayrollSandboxStore;
  run: StoredPayrollRun;
  intentId: string;
  adapter: PayrollInitiationAdapter;
  environment: 'SANDBOX' | 'LIVE';
  actorId: string;
}): Promise<{ created: number; ledgers: PaymentLedger[] }> {
  const { store, adapter, environment, actorId } = input;
  const added = newInstructionLedgers(input.run);
  const fresh = new Set(added.map((l) => l.instruction.id));
  const unchanged =
    added.length === 0 && input.run.initiationIntentId === input.intentId;
  const prepared = unchanged
    ? input.run
    : await store.put(
        {
          ...input.run,
          ledgers: [...input.run.ledgers, ...added],
          initiationIntentId: input.intentId,
        },
        actorId,
      );
  const ledgers = prepared.ledgers.map((ledger) => {
    if (hasInitiationOutcome(ledger)) return ledger;
    if (fresh.has(ledger.instruction.id)) {
      return attemptInitiation(ledger, adapter, environment);
    }
    return recordLostResponse(ledger, environment);
  });
  const changed = ledgers.some((l, i) => l !== prepared.ledgers[i]);
  if (changed) await store.put({ ...prepared, ledgers }, actorId);
  return { created: added.length, ledgers };
}

function recordLostResponse(
  ledger: PaymentLedger,
  environment: 'SANDBOX' | 'LIVE',
): PaymentLedger {
  const fact: PaymentFact = {
    id: `effect:${ledger.instruction.effectId}:initiation`,
    kind: 'INITIATION_LOST_RESPONSE',
    instructionId: ledger.instruction.id,
    employeeId: ledger.instruction.employeeId,
    amount: ledger.instruction.amount,
    currency: ledger.instruction.currency,
    evidence: null,
  };
  const appended = appendPaymentFact(ledger, fact, environment);
  return appended.ok ? appended.ledger : ledger;
}

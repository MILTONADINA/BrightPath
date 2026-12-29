import { Prisma } from '@prisma/client';
import { formatMinorUnits } from './payroll-money';
import { instructedElsewhere } from './payroll-period';
import {
  appendPaymentFact,
  type PaymentFact,
  type PaymentLedger,
} from './payroll-payment';
import {
  attemptInitiation,
  hasInitiationOutcome,
  initiationOutcomeFactId,
  issueEffectId,
  recordPreAttempt,
} from './payroll-initiation';
import type { PayrollInitiationAdapter } from './payroll-initiation.adapter';
import type {
  PayrollSandboxStore,
  StoredPayrollRun,
} from './payroll-run-context';

/**
 * Per-employee instructions for the NET lines not yet instructed. `elsewhere`
 * is what other runs of the period already instructed; only the rest of the net
 * is owed, and nothing at all when none is left (D29-PERIOD-ONCE-001).
 */
export function newInstructionLedgers(
  run: StoredPayrollRun,
  elsewhere: ReadonlyMap<string, Prisma.Decimal> = new Map(),
): PaymentLedger[] {
  const known = new Set(run.ledgers.map((l) => l.instruction.id));
  return (run.calculation?.lines ?? [])
    .filter((l) => l.kind === 'NET')
    .flatMap((l) => {
      const prior = elsewhere.get(l.employeeId);
      if (!prior) return [l];
      const owed = new Prisma.Decimal(l.amount).minus(prior);
      if (owed.lessThanOrEqualTo(0)) return [];
      return [{ ...l, amount: formatMinorUnits(owed, l.currency) }];
    })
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
 * instruction with its server-issued effect id, its pre-attempt fact and the
 * batch intent before any provider request. Phase 2 calls the provider only for instructions this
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
  // Nothing new to instruct needs no look at the other runs of the period.
  const elsewhere = newInstructionLedgers(input.run).length
    ? await instructedElsewhere(store, input.run)
    : undefined;
  const added = newInstructionLedgers(input.run, elsewhere).map((l) =>
    recordPreAttempt(l, environment),
  );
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
    id: initiationOutcomeFactId(ledger.instruction.effectId),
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

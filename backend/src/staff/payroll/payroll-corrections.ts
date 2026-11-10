import { Prisma } from '@prisma/client';
import {
  derivePaymentState,
  mayInstructAgain,
  PaymentLedger,
  PaymentState,
} from './payroll-payment';
import {
  currencyMinorUnits,
  formatMinorUnits,
  PAYROLL_AMOUNT_PATTERN,
} from './payroll-money';

/**
 * Remaining payable headroom and linked correction versions (FR-007, FR-008,
 * US-29.6). Committed value is every live instruction; a RETURNED instruction
 * releases its amount exactly once. Nothing settled or indeterminate is
 * released by a timeout, and corrections append a new version.
 */
export const PAYROLL_HEADROOM_EXCEEDED = 'payroll.headroom_exceeded';
export const PAYROLL_CORRECTION_BELOW_COMMITTED =
  'payroll.correction_below_committed';

const LIVE_STATES: readonly PaymentState[] = [
  'INSTRUCTED',
  'INDETERMINATE',
  'ACCEPTED',
  'SETTLED',
  'UNRESOLVED',
];

export interface HeadroomReport {
  currency: string;
  approvedNet: string;
  committed: string;
  remaining: string;
  returnedReleased: string;
}

export function computeHeadroom(input: {
  approvedNet: string;
  currency: string;
  ledgers: readonly PaymentLedger[];
}): HeadroomReport {
  let committed = new Prisma.Decimal(0);
  let released = new Prisma.Decimal(0);
  for (const ledger of input.ledgers) {
    if (ledger.instruction.currency !== input.currency) {
      throw new TypeError('headroom never combines currencies');
    }
    const amount = new Prisma.Decimal(ledger.instruction.amount);
    const state = derivePaymentState(ledger);
    if (LIVE_STATES.includes(state)) {
      committed = committed.plus(amount);
    } else if (state === 'RETURNED') {
      released = released.plus(amount);
    }
  }
  const approved = new Prisma.Decimal(input.approvedNet);
  const minor = (value: Prisma.Decimal) =>
    formatMinorUnits(value, input.currency);
  return {
    currency: input.currency,
    approvedNet: minor(approved),
    committed: minor(committed),
    remaining: minor(approved.minus(committed)),
    returnedReleased: minor(released),
  };
}

/** A new instruction is admitted only while headroom remains and the employee may be instructed. */
export function admitInstruction(
  headroom: HeadroomReport,
  ledgers: readonly PaymentLedger[],
  amount: string,
): { ok: true } | { ok: false; code: string } {
  if (!PAYROLL_AMOUNT_PATTERN.test(amount) || amount.startsWith('-')) {
    return { ok: false, code: 'payroll.input_invalid' };
  }
  if (ledgers.some((l) => !mayInstructAgain(derivePaymentState(l)))) {
    return { ok: false, code: 'payroll.instruction_not_repayable' };
  }
  return new Prisma.Decimal(amount).greaterThan(headroom.remaining)
    ? { ok: false, code: PAYROLL_HEADROOM_EXCEEDED }
    : { ok: true };
}

export type CorrectionKind = 'LATE_RETURN' | 'RETROACTIVE_RULE' | 'OFF_CYCLE';

export interface PayrollRunVersion {
  readonly runId: string;
  readonly version: number;
  readonly parentRunId: string | null;
  readonly approvedNet: string;
  readonly currency: string;
  /** The correction that produced this version; null for the original. */
  readonly correctionId: string | null;
}

/**
 * Append a linked correction version. The parent is never edited. Replay is
 * detected by searching the run's known versions for the same correction id,
 * so a retried request returns the existing version and applies nothing twice.
 */
export function appendCorrection(input: {
  parent: PayrollRunVersion;
  known: readonly PayrollRunVersion[];
  correctionId: string;
  kind: CorrectionKind;
  deltaNet: string;
  committed: string;
}):
  | { ok: true; version: PayrollRunVersion; replay: boolean }
  | { ok: false; code: string } {
  const existing = input.known.find(
    (v) => v.correctionId === input.correctionId,
  );
  if (existing) {
    return { ok: true, version: existing, replay: true };
  }
  if (
    !PAYROLL_AMOUNT_PATTERN.test(input.deltaNet) ||
    new Prisma.Decimal(input.deltaNet).decimalPlaces() >
      currencyMinorUnits(input.parent.currency)
  ) {
    return { ok: false, code: 'payroll.input_invalid' };
  }
  const next = new Prisma.Decimal(input.parent.approvedNet).plus(
    input.deltaNet,
  );
  if (next.lessThan(input.committed)) {
    return { ok: false, code: PAYROLL_CORRECTION_BELOW_COMMITTED };
  }
  return {
    ok: true,
    replay: false,
    version: Object.freeze({
      runId: `${input.parent.runId}.v${input.parent.version + 1}`,
      version: input.parent.version + 1,
      parentRunId: input.parent.runId,
      approvedNet: formatMinorUnits(next, input.parent.currency),
      currency: input.parent.currency,
      correctionId: input.correctionId,
    }),
  };
}

/**
 * D29-RETURN-BOUND: a bank return binds to exactly one instruction and is
 * applied once. Its signed reference is built from the stored instruction.
 */
import { Prisma } from '@prisma/client';
import type { PaymentInstruction, PaymentLedger } from './payroll-payment';
import {
  type PayrollSandboxStore,
  refuse,
  type StoredPayrollRun,
} from './payroll-run-context';

export const PAYROLL_RETURN_ALREADY_APPLIED = 'payroll.return_already_applied';
export const PAYROLL_RETURN_REFERENCE_MISMATCH =
  'payroll.return_reference_mismatch';

/** What the bank signs for a return: id, employee, amount and currency. */
export function returnReference(
  returnId: string,
  { id, employeeId, amount, currency }: PaymentInstruction,
): string {
  return `return:${returnId}:${id}:${employeeId}:${amount}:${currency}`;
}

/** One instruction takes one return. */
export function refuseSecondReturn(ledger: PaymentLedger): void {
  if (ledger.facts.some((f) => f.kind === 'RETURN')) {
    throw refuse(409, PAYROLL_RETURN_ALREADY_APPLIED);
  }
}

/**
 * Also refuses a return id already used on any instruction of this run, or by a
 * return of any other run of the school.
 */
export async function refuseAppliedReturn(
  store: PayrollSandboxStore,
  run: StoredPayrollRun,
  ledger: PaymentLedger,
  returnId: string,
): Promise<void> {
  refuseSecondReturn(ledger);
  const onThisRun = run.ledgers.some((l) =>
    l.facts.some((f) => f.id === returnId),
  );
  if (onThisRun || (await store.repository.hasReturn(run, returnId))) {
    throw refuse(409, PAYROLL_RETURN_ALREADY_APPLIED);
  }
}

/** Return evidence releases an instruction only at its own exact value. */
export function requireWholeReturn(
  instruction: PaymentInstruction,
  evidence: { amount: string; currency: string },
): void {
  const whole =
    evidence.currency === instruction.currency &&
    new Prisma.Decimal(evidence.amount).equals(instruction.amount);
  if (!whole) throw refuse(422, PAYROLL_RETURN_REFERENCE_MISMATCH);
}

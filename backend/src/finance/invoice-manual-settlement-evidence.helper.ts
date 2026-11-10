import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Evidence a cash or bank settlement must carry before a settlement fact is
 * committed (BP-FIN-MANUAL-SETTLEMENT-001, BP-BLUEPRINT-0258-R01-AC-001): the
 * receipt or bank reference, the captured date and the custody/evidence
 * provenance. Cash and bank references are separate namespaces (payment_method).
 */
const SOURCE_REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._/-]{1,98}[A-Za-z0-9]$/;
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface SettlementEvidence {
  reference: string;
  capturedDate: string;
  evidenceReference: string;
}

/** A calendar day at UTC midnight: the form every @db.Date column stores. */
function utcMidnight(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

function isCalendarDay(value: string): boolean {
  if (!CALENDAR_DAY.test(value)) return false;
  const day = utcMidnight(value);
  return (
    !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value
  );
}

/** Refuses a missing or malformed reference, captured date or evidence before any write. */
export function parseSettlementEvidence(input: {
  receipt_or_bank_reference: unknown;
  captured_date: unknown;
  evidence_reference: unknown;
}): SettlementEvidence {
  const reference = input.receipt_or_bank_reference;
  const capturedDate = input.captured_date;
  const evidence = input.evidence_reference;
  if (typeof reference !== 'string' || !SOURCE_REFERENCE.test(reference)) {
    throw new BadRequestException(
      'receipt_or_bank_reference is required: 3 to 100 letters, digits, ".", "_", "/" or "-"',
    );
  }
  if (typeof capturedDate !== 'string' || !isCalendarDay(capturedDate)) {
    throw new BadRequestException(
      'captured_date is required as a calendar date, YYYY-MM-DD',
    );
  }
  if (
    typeof evidence !== 'string' ||
    evidence.trim().length < 3 ||
    evidence.length > 200
  ) {
    throw new BadRequestException(
      'evidence_reference is required: 3 to 200 characters',
    );
  }
  return { reference, capturedDate, evidenceReference: evidence };
}

/** The payment columns for the evidence. The payment is dated by the captured date. */
export function evidenceColumns(evidence: SettlementEvidence) {
  return {
    source_reference: evidence.reference,
    captured_date: utcMidnight(evidence.capturedDate),
    evidence_reference: evidence.evidenceReference,
    payment_date: utcMidnight(evidence.capturedDate),
  };
}

/** A captured date after the school's local day is refused before any write. */
export function assertNotFutureCapture(
  evidence: SettlementEvidence,
  localDate: string,
): void {
  if (evidence.capturedDate > localDate) {
    throw new BadRequestException(
      "captured_date cannot be after the school's local date",
    );
  }
}

/**
 * A reference is unique per tenant, school and payment method, and a reused one
 * fails closed (the database enforces the same key). A school with no
 * organization is matched on NULL.
 */
export async function assertReferenceUnused(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    organizationId: string | null;
    method: string;
    reference: string;
  },
): Promise<void> {
  const used = await tx.payments.findFirst({
    where: {
      tenant_id: args.tenantId,
      organization_id: args.organizationId,
      payment_method: args.method,
      source_reference: args.reference,
    },
    select: { id: true },
  });
  if (used) {
    throw new ConflictException(
      'This receipt or bank reference has already been used for a settlement at this school',
    );
  }
}

/**
 * A replayed key must be the same settlement: same invoice, amount, method and
 * evidence. The committed record is never overwritten by a replay.
 */
export function assertReplayMatches(
  payment: {
    deleted_at: Date | null;
    invoice_id: string | null;
    amount: unknown;
    payment_method: string;
    source_reference: string | null;
    evidence_reference: string | null;
    captured_date: Date | null;
  },
  expected: {
    invoiceId: string;
    amount: Prisma.Decimal;
    method: string;
    evidence: SettlementEvidence;
  },
): void {
  const sameDay =
    payment.captured_date !== null &&
    payment.captured_date.toISOString().slice(0, 10) ===
      expected.evidence.capturedDate;
  if (
    payment.deleted_at !== null ||
    payment.invoice_id !== expected.invoiceId ||
    !new Prisma.Decimal(payment.amount as Prisma.Decimal.Value).equals(
      expected.amount,
    ) ||
    payment.payment_method !== expected.method ||
    payment.source_reference !== expected.evidence.reference ||
    payment.evidence_reference !== expected.evidence.evidenceReference ||
    !sameDay
  ) {
    throw new ConflictException(
      'Idempotency key was already used for a different settlement',
    );
  }
}

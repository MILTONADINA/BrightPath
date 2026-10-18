import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { Db, intentConflict } from './transport-core.helper';

const RECEIPT_SCHEMA = [
  'BPA-TRANSPORT assignment consent receipts',
  '20261017120000_transport_assignment_intent_consent.sql',
] as const;

export interface AssignmentIntentReceipt {
  assignment_id: string;
  consent_ref: string | null;
}

/** Typed SQL keeps the receipt projection explicit, including legacy nulls. */
export function readAssignmentIntent(
  db: Db,
  tenantId: string,
  intentId: string,
) {
  return requireAppliedSchema(...RECEIPT_SCHEMA, async () => {
    const [receipt] = await db.$queryRaw<AssignmentIntentReceipt[]>(Prisma.sql`
      SELECT assignment_id, consent_ref FROM public.transport_trip_assignment_intents
      WHERE tenant_id = ${tenantId}::uuid AND intent_id = ${intentId}::uuid
    `);
    return receipt ?? null;
  });
}

/** The append-only ledger, not the mutable seat, owns each intent's consent. */
export function recordAssignmentIntent(
  db: Db,
  tenantId: string,
  organizationId: string,
  assignmentId: string,
  input: { intentId: string; consentRef: string },
) {
  return requireAppliedSchema(...RECEIPT_SCHEMA, () =>
    db.$executeRaw(Prisma.sql`
    INSERT INTO public.transport_trip_assignment_intents
      (tenant_id, organization_id, assignment_id, intent_id, consent_ref)
    VALUES (${tenantId}::uuid, ${organizationId}::uuid, ${assignmentId}::uuid,
      ${input.intentId}::uuid, ${input.consentRef})
  `),
  );
}

export function assertAssignmentIntent(
  receipt: AssignmentIntentReceipt | null,
  assignmentId: string,
  consentRef: string,
) {
  // No trustworthy payload was retained for legacy receipts. Never reconstruct
  // it from a seat that could since have been reassigned with another consent.
  if (
    receipt &&
    (receipt.assignment_id !== assignmentId ||
      receipt.consent_ref !== consentRef)
  ) {
    throw intentConflict();
  }
}

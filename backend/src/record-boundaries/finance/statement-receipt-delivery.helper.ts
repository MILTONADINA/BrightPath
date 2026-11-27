import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { RECORD_BOUNDARY_OPERATIONS as OPS } from '../../common/capabilities/record-boundaries.capabilities';
import {
  assertSameRecordIntent,
  isUniqueViolation,
  recordIntentDigest,
  recordNotFound,
  scopeNamesLeaf,
  writeRecordAudit,
  type RecordBoundaryDb,
} from '../record-boundary-common.helper';
import {
  RECEIPT_SELECT,
  receiptView,
  scopedReceipt,
  supersededBy,
} from './statement-receipt-write.helper';
import type {
  RecordBoundaryReceiptDeliverDto,
  RecordBoundaryReceiptDeliveryResponseDto,
  RecordBoundaryReceiptResponseDto,
} from './dto/statement-receipt.dto';

/**
 * Receipt delivery is a separate operation from issue (FR-034): queuing or
 * acknowledging a delivery never changes settlement or receipt state, and the
 * recipient's authority is checked when the delivery is requested and again
 * whenever the recipient retrieves it.
 *
 * Which guardian relationship makes someone a payer-recipient of a learner's
 * receipts (custody, financial responsibility, primary contact) is not decided,
 * and guardian/payer surfaces are disabled, so the policy below admits no one.
 */
export function isPayerRecipientPolicyApproved(): boolean {
  return false;
}

/**
 * True only while the guardian is currently linked to the learner in this
 * tenant, has an account and the payer-recipient policy is approved.
 */
export async function recipientHasCurrentAuthority(
  tx: RecordBoundaryDb,
  tenantId: string,
  studentId: string,
  guardianId: string,
): Promise<{ authorized: boolean; userId: string | null }> {
  const link = await tx.student_guardians.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      guardian_id: guardianId,
      guardians: { is: { tenant_id: tenantId, user_id: { not: null } } },
    },
    select: { guardians: { select: { user_id: true } } },
  });
  const userId = link?.guardians.user_id ?? null;
  return { authorized: !!userId && isPayerRecipientPolicyApproved(), userId };
}

const DELIVERY_SELECT = {
  id: true,
  receipt_id: true,
  recipient_guardian_id: true,
  channel: true,
  state: true,
  request_digest: true,
  requested_at: true,
  organization_id: true,
} as const;

function deliveryView(row: {
  id: string;
  receipt_id: string;
  recipient_guardian_id: string;
  channel: string;
  requested_at: Date;
}): RecordBoundaryReceiptDeliveryResponseDto {
  return {
    id: row.id,
    receipt_id: row.receipt_id,
    recipient_guardian_id: row.recipient_guardian_id,
    channel: row.channel,
    state: 'QUEUED',
    requested_at: row.requested_at.toISOString(),
  };
}

/** Queue one recipient delivery of the latest receipt version. No provider is called. */
export async function deliverReceipt(
  tx: RecordBoundaryDb,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  receiptId: string,
  dto: RecordBoundaryReceiptDeliverDto,
): Promise<RecordBoundaryReceiptDeliveryResponseDto> {
  const digest = recordIntentDigest(OPS.STATEMENT_RECEIPT_DELIVER, dto, {
    receiptId,
  });
  const prior = await tx.statement_receipt_deliveries.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
    select: DELIVERY_SELECT,
  });
  if (prior) {
    if (!scopeNamesLeaf(scope, prior.organization_id)) throw recordNotFound();
    assertSameRecordIntent(prior.request_digest, digest);
    return deliveryView(prior);
  }
  const receipt = await scopedReceipt(tx, tenantId, scope, { id: receiptId });
  if (await supersededBy(tx, receipt)) {
    throw new DomainException(
      ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT,
      'A newer version of this receipt exists. Deliver the latest version.',
    );
  }
  const authority = await recipientHasCurrentAuthority(
    tx,
    tenantId,
    receipt.student_id,
    dto.recipient_guardian_id,
  );
  if (!authority.authorized) {
    throw new DomainException(
      ErrorCode.STATEMENT_RECEIPT_RECIPIENT_NOT_AUTHORIZED,
      'This person cannot receive receipts for this learner.',
    );
  }
  try {
    const row = await tx.statement_receipt_deliveries.create({
      data: {
        tenant_id: tenantId,
        organization_id: receipt.organization_id,
        receipt_id: receipt.id,
        recipient_guardian_id: dto.recipient_guardian_id,
        channel: dto.channel,
        state: 'QUEUED',
        intent_id: dto.intent_id,
        request_digest: digest,
        requested_by: actorId,
      },
      select: DELIVERY_SELECT,
    });
    await writeRecordAudit(tx, {
      tenantId,
      organizationId: receipt.organization_id,
      actorId,
      action: 'STATEMENT_RECEIPT_DELIVERY_QUEUE',
      resourceType: 'StatementReceiptDelivery',
      resourceId: row.id,
      changes: { receipt_id: receipt.id, channel: dto.channel },
    });
    return deliveryView(row);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new DomainException(
        ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT,
        'This receipt is already queued for this recipient on this channel.',
      );
    }
    throw error;
  }
}

/**
 * A recipient retrieves a delivered receipt. Authority is re-proved now, not
 * taken from the time of delivery: an unlinked guardian, another user or a
 * withdrawn policy all get the same non-disclosing 404.
 */
export async function retrieveDeliveredReceipt(
  tx: RecordBoundaryDb,
  actorId: string,
  tenantId: string,
  deliveryId: string,
): Promise<RecordBoundaryReceiptResponseDto> {
  const delivery = await tx.statement_receipt_deliveries.findFirst({
    where: { id: deliveryId, tenant_id: tenantId },
    select: DELIVERY_SELECT,
  });
  if (!delivery) throw recordNotFound();
  const receipt = await tx.statement_receipts.findFirst({
    where: {
      id: delivery.receipt_id,
      tenant_id: tenantId,
      organization_id: delivery.organization_id,
    },
    select: RECEIPT_SELECT,
  });
  if (!receipt) throw recordNotFound();
  const authority = await recipientHasCurrentAuthority(
    tx,
    tenantId,
    receipt.student_id,
    delivery.recipient_guardian_id,
  );
  if (!authority.authorized || authority.userId !== actorId)
    throw recordNotFound();
  return receiptView(tx, receipt);
}

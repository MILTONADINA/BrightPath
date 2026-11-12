import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * FR-016 / FR-022: disclosure authority for one exact purpose and recipient is read from
 * the latest grant row for that pair, inside the caller's transaction. A withdrawn or
 * absent grant refuses. Denials carry a code only, never the recipient identifier.
 */
export async function assertDisclosureAuthorized(
  tx: Prisma.TransactionClient,
  tenantId: string,
  purposeCode: string,
  recipientId: string,
): Promise<void> {
  const latest = await tx.transcript_disclosure_grants.findFirst({
    where: {
      tenant_id: tenantId,
      purpose_code: purposeCode,
      recipient_id: recipientId,
    },
    orderBy: { recorded_at: 'desc' },
    select: { status: true },
  });
  if (!latest || latest.status !== 'granted') {
    throw new ForbiddenException({
      code: 'DISCLOSURE.NOT_AUTHORIZED',
      message: 'No current disclosure grant for this purpose and recipient',
    });
  }
}

/**
 * FR-016: a delivery must match the request's latest selection. A substituted recipient
 * or purpose has not been re-selected and is refused until it is.
 */
export async function assertSelectionMatches(
  tx: Prisma.TransactionClient,
  tenantId: string,
  requestId: string,
  purposeCode: string,
  recipientId: string,
): Promise<void> {
  const selection = await tx.transcript_request_selections.findFirst({
    where: { tenant_id: tenantId, request_id: requestId },
    orderBy: { selected_at: 'desc' },
    select: { purpose_code: true, recipient_id: true },
  });
  if (
    !selection ||
    selection.purpose_code !== purposeCode ||
    selection.recipient_id !== recipientId
  ) {
    throw new ConflictException({
      code: 'DISCLOSURE.RESELECTION_REQUIRED',
      message: 'The purpose or recipient was not selected for this request',
    });
  }
}

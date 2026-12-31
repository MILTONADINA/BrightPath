import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { BulkNoticeLink } from './bulk-notice-audience.helper';
import {
  dropWithheldGuardians,
  type LeftOutReason,
} from './bulk-notice-consent.helper';
import type { BulkNoticeTransport } from './bulk-notice.transport';

/** The terminal receipt of a guardian who may no longer be sent to. */
export const NOT_SENT_CONSENT = 'test:not-sent-consent:';

export interface SendArgs {
  tenantId: string;
  organizationId: string;
  noticeId: string;
  authorId: string;
  /** The links approval resolved and found reachable or not. */
  links: readonly BulkNoticeLink[];
  approved: readonly string[];
}

/**
 * features/feature-09 FR-030: the only way to the transport. Every rule is read
 * again here, at the moment of the hand-off, so a repeated attempt is checked
 * like the first. Whoever no longer passes is recorded as not sent, consent:
 * an end state, not a retry.
 */
export async function sendBulkNotice(
  tx: Prisma.TransactionClient,
  transport: BulkNoticeTransport,
  args: SendArgs,
): Promise<{ sent: number; leftOut: Map<string, LeftOutReason> }> {
  const { tenantId, organizationId, noticeId, approved } = args;
  const now = await dropWithheldGuardians(
    tx,
    tenantId,
    args.authorId,
    args.links,
    new Date(),
  );
  const stillAllowed = new Set(now.recipients);
  const recipients = approved.filter((id) => stillAllowed.has(id));
  const receipts =
    recipients.length > 0 ? await transport.deliver(recipients) : [];
  const withheld = approved
    .filter((id) => !stillAllowed.has(id))
    .map((recipientUserId) => ({
      recipientUserId,
      ref: `${NOT_SENT_CONSENT}${randomUUID()}`,
    }));
  await tx.bulk_notice_recipients.createMany({
    data: [...receipts, ...withheld].map((receipt) => ({
      tenant_id: tenantId,
      organization_id: organizationId,
      bulk_notice_id: noticeId,
      recipient_user_id: receipt.recipientUserId,
      transport_ref: receipt.ref,
    })),
  });
  return { sent: receipts.length, leftOut: now.leftOut };
}

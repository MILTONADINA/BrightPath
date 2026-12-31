import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma, bulk_notices } from '@prisma/client';
import { resolveBulkNoticeLinks } from './bulk-notice-audience.helper';
import { dropWithheldGuardians } from './bulk-notice-consent.helper';
import { summarizeLeftOut } from './bulk-notice-left-out.helper';
import { sendBulkNotice } from './bulk-notice-send.helper';
import type { BulkNoticeTransport } from './bulk-notice.transport';
import type { BulkNoticeLeftOutDto } from './dto/bulk-notice.dto';

export interface DecideArgs {
  tenantId: string;
  actorId: string;
  schools: string[];
  noticeId: string;
  decision: 'approve' | 'reject';
}

/**
 * features/feature-09 FR-030: one decision, by a second person, in the caller's
 * transaction. The pending row is taken by a conditional update, so of two
 * concurrent decisions one writes and the other conflicts.
 */
export async function decideBulkNoticeIn(
  tx: Prisma.TransactionClient,
  transport: BulkNoticeTransport,
  args: DecideArgs,
): Promise<{ notice: bulk_notices; leftOut?: BulkNoticeLeftOutDto }> {
  const { tenantId, actorId, schools, noticeId, decision } = args;
  const notice = await tx.bulk_notices.findFirst({
    where: {
      id: noticeId,
      tenant_id: tenantId,
      organization_id: { in: schools },
    },
  });
  if (!notice) throw new NotFoundException('Bulk notice not found');
  if (notice.requested_by === actorId) {
    throw new ForbiddenException('BULK_NOTICE_SECOND_PERSON_REQUIRED');
  }
  const status = decision === 'approve' ? 'sent' : 'rejected';
  if (notice.status !== 'pending') {
    if (notice.decided_by === actorId && notice.status === status) {
      return { notice };
    }
    throw new ConflictException('BULK_NOTICE_ALREADY_DECIDED');
  }
  const organizationId = notice.organization_id;
  const decidedAt = new Date();
  const links =
    decision === 'approve'
      ? await resolveBulkNoticeLinks(
          tx,
          tenantId,
          organizationId,
          notice.class_id,
        )
      : [];
  const { recipients, leftOut } = await dropWithheldGuardians(
    tx,
    tenantId,
    notice.requested_by,
    links,
    decidedAt,
  );
  if (decision === 'approve' && recipients.length === 0) {
    throw new UnprocessableEntityException('BULK_NOTICE_NO_RECIPIENTS');
  }
  const decided = {
    status,
    decided_by: actorId,
    decided_at: decidedAt,
    recipient_count: 0,
  };
  const taken = await tx.bulk_notices.updateMany({
    where: {
      id: noticeId,
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'pending',
    },
    data: decided,
  });
  if (taken.count !== 1) {
    throw new ConflictException('BULK_NOTICE_ALREADY_DECIDED');
  }
  let sent = 0;
  if (recipients.length > 0) {
    const result = await sendBulkNotice(tx, transport, {
      tenantId,
      organizationId,
      noticeId,
      authorId: notice.requested_by,
      links,
      approved: recipients,
    });
    sent = result.sent;
    for (const [userId, reason] of result.leftOut) leftOut.set(userId, reason);
    await tx.bulk_notices.updateMany({
      where: {
        id: noticeId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      data: { recipient_count: sent },
    });
  }
  const summary = summarizeLeftOut(leftOut, sent);
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorId,
      action: 'UPDATE',
      resource_type: 'bulk_notice',
      resource_id: noticeId,
      changes: {
        status,
        recipients: sent,
        excluded: leftOut.size,
        not_sent_at_sending: recipients.length - sent,
        transport: 'TEST',
      },
      status: 'success',
    },
  });
  return {
    notice: { ...notice, ...decided, recipient_count: sent },
    ...(decision === 'approve' ? { leftOut: summary } : {}),
  };
}

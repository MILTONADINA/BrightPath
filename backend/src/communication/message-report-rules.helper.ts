import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';
import type { MessageReportResponseDto } from './dto/message-report.dto';

/**
 * features/feature-09 FR-016 (BP-COMMS-REPORT-001, BP-COMMS-REPORT-AC-001). Report
 * rules shared by MessageReportService: the evidence digest (a minimum, not a copy
 * of the content), the request digest for intent replay, the response projection,
 * and the audit writer. A report never changes the reported message.
 */

export interface ReportedMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: Date;
}

export function evidenceDigest(message: ReportedMessage): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        message.id,
        message.conversation_id,
        message.sender_id,
        message.created_at.toISOString(),
        message.content,
      ]),
    )
    .digest('hex');
}

export function reportRequestDigest(args: {
  conversationId: string;
  messageId: string;
  purpose: string;
  reasonCode: string;
}): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        args.conversationId,
        args.messageId,
        args.purpose,
        args.reasonCode,
      ]),
    )
    .digest('hex');
}

/** Response projection: never the reporter, the content or the evidence digest. */
export function toReportResponse(row: {
  id: string;
  conversation_id: string;
  message_id: string;
  purpose: string;
  reason_code: string;
  status: string;
  created_at: Date;
}): MessageReportResponseDto {
  return {
    id: row.id,
    conversation_id: row.conversation_id,
    message_id: row.message_id,
    purpose: row.purpose,
    reason_code: row.reason_code,
    status: row.status,
    created_at: row.created_at,
  };
}

export async function auditMessageReport(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  args: {
    tenantId: string;
    actorId: string;
    resourceId: string;
    changes: Prisma.InputJsonObject;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: args.tenantId,
      user_id: args.actorId,
      action: 'CREATE',
      resource_type: 'comm_message_report',
      resource_id: args.resourceId,
      changes: args.changes,
      status: 'success',
    },
  });
}

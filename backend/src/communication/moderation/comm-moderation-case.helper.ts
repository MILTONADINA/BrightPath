import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ModerationStepRow } from './comm-moderation-rules.helper';

type CaseClient = Pick<
  PrismaService | Prisma.TransactionClient,
  'comm_message_reports' | 'conversation_messages' | 'comm_moderation_steps'
>;

export interface ModerationCase {
  report: {
    id: string;
    purpose: string;
    reason_code: string;
    evidence_digest: string;
  };
  parties: { reporterId: string; senderId: string };
  /** The reported message and its conversation, for restoration rechecks (FR-009). */
  target: { conversationId: string; messageId: string };
  steps: ModerationStepRow[];
}

/**
 * Loads one case by report id, tenant-predicated: the report, the author of the reported
 * message (a party who may not act on the case) and the ordered steps. Null when the
 * report or its message is not in the tenant.
 */
export async function loadModerationCase(
  prisma: CaseClient,
  tenantId: string,
  reportId: string,
): Promise<ModerationCase | null> {
  const report = await prisma.comm_message_reports.findFirst({
    where: { id: reportId, tenant_id: tenantId },
    select: {
      id: true,
      purpose: true,
      reason_code: true,
      evidence_digest: true,
      reporter_id: true,
      message_id: true,
      conversation_id: true,
    },
  });
  if (!report) return null;
  const message = await prisma.conversation_messages.findFirst({
    where: { id: report.message_id, tenant_id: tenantId },
    select: { sender_id: true },
  });
  if (!message) return null;
  const steps = await prisma.comm_moderation_steps.findMany({
    where: { tenant_id: tenantId, report_id: reportId },
    orderBy: { seq: 'asc' },
    take: 50,
    select: {
      id: true,
      seq: true,
      kind: true,
      outcome: true,
      actor_id: true,
      reasons: true,
      created_at: true,
      named_version_ids: true,
    },
  });
  return {
    report: {
      id: report.id,
      purpose: report.purpose,
      reason_code: report.reason_code,
      evidence_digest: report.evidence_digest,
    },
    parties: { reporterId: report.reporter_id, senderId: message.sender_id },
    target: {
      conversationId: report.conversation_id,
      messageId: report.message_id,
    },
    steps,
  };
}

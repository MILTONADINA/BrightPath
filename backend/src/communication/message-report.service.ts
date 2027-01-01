import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from './outbox/comm-capability-grants';
import {
  admitCommWrite,
  NO_PARTICIPANT_SCHOOL,
  requireCommParticipant,
  type CommParticipant,
} from './comm-participant.helper';
import {
  CreateMessageReportDto,
  MessageReportResponseDto,
} from './dto/message-report.dto';
import {
  auditMessageReport,
  evidenceDigest,
  reportRequestDigest,
  toReportResponse,
} from './message-report-rules.helper';
import { mayAccessGroupMessage } from '../messages/conversation-group-window.helper';

const REPORT_MESSAGE_UNAVAILABLE = 'REPORT_MESSAGE_UNAVAILABLE';

/**
 * features/feature-09 FR-016 (BP-COMMS-REPORT-001, BP-COMMS-REPORT-AC-001). A current
 * participant reports one message. The report is recorded and left open; it does not
 * change the message, its priority or its visibility. Duplicates by the same reporter
 * collapse onto the open report. Reads are limited to the reporter.
 */
@Injectable()
export class MessageReportService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async create(
    tenantId: string,
    reporterId: string,
    dto: CreateMessageReportDto,
    caller: CommParticipant = NO_PARTICIPANT_SCHOOL,
  ): Promise<MessageReportResponseDto> {
    // FR-024.e: being able to message is asked first; the ownership and
    // relationship checks below still apply.
    await requireCommParticipant(this.grants, tenantId, reporterId, caller);
    const participant = await this.prisma.conversation_participants.findFirst({
      where: {
        conversation_id: dto.conversation_id,
        user_id: reporterId,
        tenant_id: tenantId,
        left_at: null,
      },
      select: { id: true },
    });
    if (!participant) throw new NotFoundException(REPORT_MESSAGE_UNAVAILABLE);

    const message = await this.prisma.conversation_messages.findFirst({
      where: {
        id: dto.message_id,
        conversation_id: dto.conversation_id,
        tenant_id: tenantId,
      },
      select: {
        id: true,
        conversation_id: true,
        sender_id: true,
        content: true,
        created_at: true,
      },
    });
    // An undated message cannot yield a stable evidence digest, so it is not reportable.
    const createdAt = message?.created_at;
    if (!message || !createdAt) {
      throw new NotFoundException(REPORT_MESSAGE_UNAVAILABLE);
    }
    // FR-029: a group message sent before the reporter joined is not theirs to report.
    if (
      !(await mayAccessGroupMessage(
        this.prisma,
        tenantId,
        reporterId,
        dto.message_id,
      ))
    ) {
      throw new NotFoundException(REPORT_MESSAGE_UNAVAILABLE);
    }
    if (message.sender_id === reporterId) {
      throw new BadRequestException('REPORT_OWN_MESSAGE_REFUSED');
    }

    const digest = reportRequestDigest({
      conversationId: dto.conversation_id,
      messageId: dto.message_id,
      purpose: dto.purpose,
      reasonCode: dto.reason_code,
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        await admitCommWrite(tx, this.grants, tenantId, reporterId, caller);
        const replay = await tx.comm_message_reports.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (
            replay.reporter_id !== reporterId ||
            replay.request_digest !== digest
          ) {
            throw new ConflictException('MESSAGE_REPORT_INTENT_REUSED');
          }
          return toReportResponse(replay);
        }
        const open = await tx.comm_message_reports.findFirst({
          where: {
            tenant_id: tenantId,
            reporter_id: reporterId,
            message_id: dto.message_id,
            status: 'open',
          },
        });
        if (open) return toReportResponse(open);

        const row = await tx.comm_message_reports.create({
          data: {
            tenant_id: tenantId,
            conversation_id: dto.conversation_id,
            message_id: dto.message_id,
            reporter_id: reporterId,
            purpose: dto.purpose,
            reason_code: dto.reason_code,
            status: 'open',
            evidence_digest: evidenceDigest({
              ...message,
              created_at: createdAt,
            }),
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await auditMessageReport(tx, {
          tenantId,
          actorId: reporterId,
          resourceId: row.id,
          changes: {
            purpose: row.purpose,
            reason_code: row.reason_code,
            status: 'open',
          },
        });
        return toReportResponse(row);
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('MESSAGE_REPORT_CONCURRENT_CHANGE');
      }
      throw err;
    }
  }

  /** The reporter's own report only. Another user's report is indistinguishable from none. */
  async get(
    tenantId: string,
    reporterId: string,
    id: string,
  ): Promise<MessageReportResponseDto> {
    const row = await this.prisma.comm_message_reports.findFirst({
      where: { id, tenant_id: tenantId, reporter_id: reporterId },
    });
    if (!row) throw new NotFoundException('MESSAGE_REPORT_NOT_FOUND');
    return toReportResponse(row);
  }
}

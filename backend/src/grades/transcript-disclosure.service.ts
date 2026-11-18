import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  RecordDisclosureGrantDto,
  SelectTranscriptRequestDto,
} from './dto/transcript-disclosure.dto';
import { assertDisclosureAuthorized } from './transcript-disclosure-authority.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

/**
 * FR-016 / FR-022 (BP-BLUEPRINT-0587-001, BP-BLUEPRINT-0589-001).
 * - recordGrant: append-only grant or withdrawal for one exact purpose and recipient.
 * - selectForRequest: the requester's purpose, recipient and type, checked against the
 *   current grant for that exact pair. Choosing a purpose alone grants nothing.
 * Every write, its intent_id key and its audit row commit in one transaction.
 */
@Injectable()
export class TranscriptDisclosureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordGrant(
    tenantId: string,
    userId: string,
    dto: RecordDisclosureGrantDto,
  ) {
    const purpose = dto.purpose_code.trim();
    const recipient = dto.recipient_id.trim();
    const replay = await this.prisma.transcript_disclosure_grants.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return assertSameGrant(replay, dto, purpose, recipient);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.transcript_disclosure_grants.create({
          data: {
            tenant_id: tenantId,
            intent_id: dto.intent_id,
            purpose_code: purpose,
            recipient_id: recipient,
            status: dto.status,
            granted_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptDisclosureGrant',
            resourceId: row.id,
            changes: { purpose_code: purpose, status: dto.status },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.transcript_disclosure_grants.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) return assertSameGrant(raced, dto, purpose, recipient);
      throw new ConflictException('Grant intent conflicts with another record');
    }
  }

  async selectForRequest(
    requestId: string,
    tenantId: string,
    userId: string,
    dto: SelectTranscriptRequestDto,
  ) {
    const purpose = dto.purpose_code.trim();
    const recipient = dto.recipient_id.trim();
    const replay = await this.prisma.transcript_request_selections.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (
        replay.request_id !== requestId ||
        replay.purpose_code !== purpose ||
        replay.recipient_id !== recipient ||
        replay.transcript_type !== dto.transcript_type
      ) {
        throw new ConflictException(
          'This intent_id was already used for a different selection',
        );
      }
      return replay;
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const request = await tx.transcript_requests.findFirst({
          where: {
            id: requestId,
            ...(await transcriptRequestSchoolWhere(tx, tenantId, userId)),
          },
          select: { id: true, student_id: true },
        });
        if (!request) {
          throw new NotFoundException('Transcript request not found');
        }
        const student = await tx.students.findFirst({
          where: { id: request.student_id, tenant_id: tenantId },
          select: { id: true },
        });
        if (!student) {
          throw new NotFoundException('Transcript request not found');
        }
        await assertDisclosureAuthorized(tx, tenantId, purpose, recipient);
        const row = await tx.transcript_request_selections.create({
          data: {
            tenant_id: tenantId,
            request_id: requestId,
            intent_id: dto.intent_id,
            purpose_code: purpose,
            recipient_id: recipient,
            transcript_type: dto.transcript_type,
            selected_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptRequestSelection',
            resourceId: row.id,
            changes: {
              requestId,
              purpose_code: purpose,
              transcript_type: dto.transcript_type,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException(
        'Selection intent conflicts with another record',
      );
    }
  }
}

function assertSameGrant<
  T extends { purpose_code: string; recipient_id: string; status: string },
>(
  existing: T,
  dto: RecordDisclosureGrantDto,
  purpose: string,
  recipient: string,
): T {
  if (
    existing.purpose_code !== purpose ||
    existing.recipient_id !== recipient ||
    existing.status !== dto.status
  ) {
    throw new ConflictException(
      'This intent_id was already used for a different grant',
    );
  }
  return existing;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

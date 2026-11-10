import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RecordTranscriptCustodyDto } from './dto/transcript-retrieval.dto';
import {
  assertIssuanceInScope,
  findTenantIssuance,
} from './transcript-issuance-scope.helper';

/**
 * FR-019 (BP-BLUEPRINT-0588-001): a physical issue records custody and receipt as an
 * append-only row, in the same transaction as its audit row. A replay with the same intent
 * and recipient returns the stored row; a different recipient on the same intent conflicts.
 */
@Injectable()
export class TranscriptCustodyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordPhysicalIssue(
    tenantId: string,
    userId: string,
    issuanceId: string,
    dto: RecordTranscriptCustodyDto,
  ) {
    const issuance = await findTenantIssuance(
      this.prisma,
      tenantId,
      issuanceId,
    );
    await assertIssuanceInScope(
      this.prisma,
      tenantId,
      userId,
      issuance.request_id,
    );
    const recipient = dto.recipient_ref.trim();
    const receiptAt = new Date(dto.receipt_at);
    if (receiptAt.getTime() > Date.now()) {
      throw new UnprocessableEntityException({
        code: 'TRANSCRIPT.CUSTODY.RECEIPT_IN_FUTURE',
        message: 'A custody receipt cannot be dated in the future',
      });
    }
    const replay = await this.prisma.transcript_custody_records.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (
        replay.issuance_id !== issuanceId ||
        replay.recipient_ref !== recipient
      ) {
        throw new ConflictException(
          'This intent_id was already used for a different custody record',
        );
      }
      return replay;
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.transcript_custody_records.create({
          data: {
            tenant_id: tenantId,
            issuance_id: issuanceId,
            intent_id: dto.intent_id,
            custody_kind: 'physical_issue',
            recipient_ref: recipient,
            receipt_at: receiptAt,
            recorded_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptCustody',
            resourceId: row.id,
            changes: {
              issuance_id: issuanceId,
              custody_kind: 'physical_issue',
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Custody intent conflicts with another record',
        );
      }
      throw error;
    }
  }
}

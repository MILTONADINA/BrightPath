import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RecordTranscriptDeliveryDto } from './dto/transcript-delivery.dto';
import { buildTranscriptDeliveryRecord } from './transcript-delivery-record.helper';
import {
  assertDisclosureAuthorized,
  assertSelectionMatches,
} from './transcript-disclosure-authority.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

/**
 * FR-017 / US-90.9: records that a transcript was DELIVERED to a recipient for a
 * purpose. The row is append-only and carries claim 'delivery_only' with
 * outcome 'not_evidenced'; it never states acceptance or reliance. The write,
 * its idempotency key and its audit row commit in one transaction.
 */
@Injectable()
export class TranscriptDeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordDelivery(
    requestId: string,
    tenantId: string,
    userId: string,
    dto: RecordTranscriptDeliveryDto,
  ) {
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) return this.assertSameDelivery(replay, requestId, dto);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const request = await tx.transcript_requests.findFirst({
          where: {
            id: requestId,
            ...(await transcriptRequestSchoolWhere(tx, tenantId, userId)),
          },
          select: { id: true },
        });
        if (!request) {
          throw new NotFoundException('Transcript request not found');
        }
        // FR-016: the delivered pair must be the selected pair and hold a current grant.
        const purpose = dto.purpose_code.trim();
        const recipient = dto.recipient_id.trim();
        await assertSelectionMatches(
          tx,
          tenantId,
          requestId,
          purpose,
          recipient,
        );
        await assertDisclosureAuthorized(tx, tenantId, purpose, recipient);
        const record = buildTranscriptDeliveryRecord({
          request_id: requestId,
          purpose_code: dto.purpose_code,
          recipient_id: dto.recipient_id,
          delivered_at: dto.delivered_at,
        });
        const row = await tx.transcript_delivery_records.create({
          data: {
            tenant_id: tenantId,
            request_id: requestId,
            intent_id: dto.intent_id,
            purpose_code: record.purpose_code,
            recipient_id: record.recipient_id,
            delivered_at: new Date(record.delivery.delivered_at),
            claim: record.claim,
            outcome_status: record.outcome.status,
            recorded_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptDelivery',
            resourceId: row.id,
            changes: {
              requestId,
              purpose_code: record.purpose_code,
              claim: record.claim,
              outcome: record.outcome.status,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // A concurrent request with the same intent_id won the key.
      const raced = await this.findByIntent(tenantId, dto.intent_id);
      if (raced) return this.assertSameDelivery(raced, requestId, dto);
      throw new ConflictException(
        'Delivery intent conflicts with another record',
      );
    }
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.transcript_delivery_records.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private assertSameDelivery<
    T extends {
      request_id: string;
      purpose_code: string;
      recipient_id: string;
    },
  >(existing: T, requestId: string, dto: RecordTranscriptDeliveryDto): T {
    if (
      existing.request_id !== requestId ||
      existing.purpose_code !== dto.purpose_code.trim() ||
      existing.recipient_id !== dto.recipient_id.trim()
    ) {
      throw new ConflictException(
        'This intent_id was already used for a different delivery',
      );
    }
    return existing;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

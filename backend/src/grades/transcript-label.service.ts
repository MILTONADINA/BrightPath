import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RecordTranscriptLabelDto } from './dto/transcript-label.dto';
import {
  labelTranscript,
  TranscriptLabelError,
  type TranscriptLabels,
} from './transcript-labels.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

/**
 * FR-014 / US-90.8: applies the scope/authenticity label rules to a transcript request
 * and persists the resulting label set append-only. The rules (labelTranscript) refuse
 * a forbidden combination before any write, mapped to a coded 422. The write, its
 * intent_id key and its audit row commit in one transaction.
 */
@Injectable()
export class TranscriptLabelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordLabels(
    requestId: string,
    tenantId: string,
    userId: string,
    dto: RecordTranscriptLabelDto,
  ) {
    const labels = applyLabelRules(dto);
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) return this.assertSameLabels(replay, requestId, dto);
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
        const row = await tx.transcript_label_records.create({
          data: {
            tenant_id: tenantId,
            request_id: requestId,
            intent_id: dto.intent_id,
            scope: labels.scope,
            authenticity: labels.authenticity,
            as_of: labels.as_of ? new Date(labels.as_of) : null,
            completeness_rule_satisfied: dto.completeness_rule_satisfied,
            pending_results: labels.pending_results,
            appealed_results: labels.appealed_results,
            omitted_results: labels.omitted_results,
            recorded_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptLabel',
            resourceId: row.id,
            changes: {
              requestId,
              scope: labels.scope,
              authenticity: labels.authenticity,
              pending: labels.pending_results.length,
              appealed: labels.appealed_results.length,
              omitted: labels.omitted_results.length,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.findByIntent(tenantId, dto.intent_id);
      if (raced) return this.assertSameLabels(raced, requestId, dto);
      throw new ConflictException('Label intent conflicts with another record');
    }
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.transcript_label_records.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private assertSameLabels<
    T extends { request_id: string; scope: string; authenticity: string },
  >(existing: T, requestId: string, dto: RecordTranscriptLabelDto): T {
    if (
      existing.request_id !== requestId ||
      existing.scope !== dto.scope ||
      existing.authenticity !== dto.authenticity
    ) {
      throw new ConflictException(
        'This intent_id was already used for different labels',
      );
    }
    return existing;
  }
}

/** Maps a label-rule refusal to a coded 422; never writes on refusal. */
function applyLabelRules(dto: RecordTranscriptLabelDto): TranscriptLabels {
  try {
    return labelTranscript({
      scope: dto.scope,
      authenticity: dto.authenticity,
      as_of: dto.as_of ?? null,
      completeness_rule_satisfied: dto.completeness_rule_satisfied,
      results: dto.results,
      issuance: null,
    });
  } catch (error) {
    if (error instanceof TranscriptLabelError) {
      throw new UnprocessableEntityException({
        code: error.code,
        message: error.message,
      });
    }
    throw error;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

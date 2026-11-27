import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RecordTranscriptFeeDto } from './dto/transcript-fee.dto';
import {
  MoneyError,
  parseFeeObligation,
  type FeeObligation,
} from './transcript-fee-obligation.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

/**
 * FR-020 / US-90.10: records a transcript fee as an exact-money obligation. A new
 * obligation supersedes the current one only with a strictly higher schedule_version;
 * superseded rows are kept. The write, its idempotency key and its audit row commit
 * together. No payment provider is called.
 */
@Injectable()
export class TranscriptFeeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordObligation(
    requestId: string,
    tenantId: string,
    userId: string,
    dto: RecordTranscriptFeeDto,
  ) {
    const obligation = requireExactMoney(dto);
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) return this.assertSameObligation(replay, requestId, obligation);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const request = await tx.transcript_requests.findFirst({
          where: {
            id: requestId,
            ...(await transcriptRequestSchoolWhere(tx, tenantId, userId)),
          },
          select: { id: true },
        });
        if (!request)
          throw new NotFoundException('Transcript request not found');
        const current = await tx.transcript_fee_obligations.findFirst({
          where: { tenant_id: tenantId, request_id: requestId },
          orderBy: { schedule_version: 'desc' },
        });
        if (
          current &&
          obligation.schedule_version <= current.schedule_version
        ) {
          throw new ConflictException(
            'A fee obligation may only be superseded by a higher schedule_version',
          );
        }
        const row = await tx.transcript_fee_obligations.create({
          data: {
            tenant_id: tenantId,
            request_id: requestId,
            intent_id: dto.intent_id,
            amount: obligation.amount,
            currency: obligation.currency,
            minor_unit_exponent: obligation.minor_unit_exponent,
            schedule_version: obligation.schedule_version,
            recorded_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptFeeObligation',
            resourceId: row.id,
            changes: {
              requestId,
              currency: obligation.currency,
              schedule_version: obligation.schedule_version,
              supersedes: current?.id ?? null,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.findByIntent(tenantId, dto.intent_id);
      if (raced) return this.assertSameObligation(raced, requestId, obligation);
      throw new ConflictException(
        'A fee obligation with this schedule_version already exists',
      );
    }
  }

  /**
   * The obligation in force: the highest schedule_version for the request.
   * INV-TENANCY-013: a request outside the caller's schools reads as having no
   * obligation, the same 404 as a missing request.
   */
  async getCurrentObligation(
    requestId: string,
    tenantId: string,
    userId: string,
  ) {
    const request = await this.prisma.transcript_requests.findFirst({
      where: {
        id: requestId,
        ...(await transcriptRequestSchoolWhere(this.prisma, tenantId, userId)),
      },
      select: { id: true },
    });
    const row =
      request &&
      (await this.prisma.transcript_fee_obligations.findFirst({
        where: { tenant_id: tenantId, request_id: requestId },
        orderBy: { schedule_version: 'desc' },
      }));
    if (!row)
      throw new NotFoundException(
        'No fee obligation is recorded for this request',
      );
    return row;
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.transcript_fee_obligations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private assertSameObligation<
    T extends {
      request_id: string;
      amount: string;
      currency: string;
      schedule_version: number;
    },
  >(existing: T, requestId: string, obligation: FeeObligation): T {
    if (
      existing.request_id !== requestId ||
      existing.amount !== obligation.amount ||
      existing.currency !== obligation.currency ||
      existing.schedule_version !== obligation.schedule_version
    ) {
      throw new ConflictException(
        'This intent_id was already used for a different fee obligation',
      );
    }
    return existing;
  }
}

/** Refuse a Boolean, a float, a wrong scale or a bad currency with a coded 422. */
function requireExactMoney(dto: RecordTranscriptFeeDto): FeeObligation {
  try {
    return parseFeeObligation({
      amount: dto.amount,
      currency: dto.currency,
      minor_unit_exponent: dto.minor_unit_exponent,
      schedule_version: dto.schedule_version,
    });
  } catch (error) {
    if (error instanceof MoneyError) {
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

import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  findActiveSmsBudget,
  SMS_BUDGET_NOT_CONFIGURED,
  SMS_BUDGET_UNAVAILABLE,
} from './sms-budget.helper';
import { SetSmsBudgetDto, SmsBudgetResponseDto } from './dto/sms-budget.dto';

interface BudgetRow {
  version: number;
  max_bytes_per_message: number;
  max_segments_per_message: number;
  period_segment_allowance: number;
  request_digest?: string;
}

function toResponse(row: BudgetRow): SmsBudgetResponseDto {
  return {
    version: row.version,
    max_bytes_per_message: row.max_bytes_per_message,
    max_segments_per_message: row.max_segments_per_message,
    period_segment_allowance: row.period_segment_allowance,
  };
}

function budgetDigest(dto: SetSmsBudgetDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        dto.max_bytes_per_message,
        dto.max_segments_per_message,
        dto.period_segment_allowance,
      ]),
    )
    .digest('hex');
}

/**
 * features/feature-09 FR-017 (BP-COMMS-SMS-BUDGET-001). Writes and reads the
 * per-tenant SMS budget. Every query is predicated on the tenant from the
 * operator's JWT; the write and its audit row commit in one transaction.
 */
@Injectable()
export class SmsBudgetService {
  constructor(private readonly prisma: PrismaService) {}

  /** The latest approved budget version. Fails closed when none is configured. */
  async activeBudget(tenantId: string): Promise<SmsBudgetResponseDto> {
    let policy: Awaited<ReturnType<typeof findActiveSmsBudget>>;
    try {
      policy = await findActiveSmsBudget(this.prisma, tenantId);
    } catch {
      throw new ServiceUnavailableException(SMS_BUDGET_UNAVAILABLE);
    }
    if (!policy) throw new NotFoundException(SMS_BUDGET_NOT_CONFIGURED);
    return toResponse(policy);
  }

  /**
   * Appends the next budget version. intent_id replays the same version; the
   * same intent_id with a different body is refused.
   */
  async setBudget(
    tenantId: string,
    actorId: string,
    dto: SetSmsBudgetDto,
  ): Promise<SmsBudgetResponseDto> {
    const digest = budgetDigest(dto);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const replay = await tx.communication_sms_budget_policies.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (replay.request_digest !== digest) {
            throw new ConflictException('SMS_BUDGET_INTENT_REUSED');
          }
          return toResponse(replay);
        }
        const latest = await tx.communication_sms_budget_policies.findFirst({
          where: { tenant_id: tenantId },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const row = await tx.communication_sms_budget_policies.create({
          data: {
            tenant_id: tenantId,
            version: (latest?.version ?? 0) + 1,
            max_bytes_per_message: dto.max_bytes_per_message,
            max_segments_per_message: dto.max_segments_per_message,
            period_segment_allowance: dto.period_segment_allowance,
            intent_id: dto.intent_id,
            request_digest: digest,
            actor_id: actorId,
          },
        });
        const changes: Prisma.InputJsonObject = {
          version: row.version,
          max_bytes_per_message: row.max_bytes_per_message,
          max_segments_per_message: row.max_segments_per_message,
          period_segment_allowance: row.period_segment_allowance,
        };
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'CREATE',
            resource_type: 'communication_sms_budget_policy',
            resource_id: row.id,
            changes,
            status: 'success',
          },
        });
        return toResponse(row);
      });
    } catch (err) {
      if (err instanceof ConflictException) throw err;
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('SMS_BUDGET_VERSION_CONFLICT');
      }
      throw err;
    }
  }
}

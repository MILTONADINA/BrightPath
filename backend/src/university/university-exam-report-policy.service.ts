import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { RecordReportPolicyDto } from './dto/university-exam-report.dto';

/**
 * FR-020 suppression policy. Append-only versions with expected_version and
 * intent_id replay. There is no default cohort size: no report can be produced
 * until a version is configured.
 */
@Injectable()
export class UniversityExamReportPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async recordPolicy(
    context: UniversityAuthorizationContext,
    dto: RecordReportPolicyDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, dto.min_cohort_size);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.university_exam_report_policies.findFirst({
          where: { tenant_id: tenantId },
          orderBy: { policy_version: 'desc' },
          select: { policy_version: true },
        });
        const current = latest?.policy_version ?? 0;
        if (current !== dto.expected_version) {
          throw new ConflictException(
            'Report policy changed; re-read the latest version',
          );
        }
        return tx.university_exam_report_policies.create({
          data: {
            tenant_id: tenantId,
            policy_version: current + 1,
            min_cohort_size: dto.min_cohort_size,
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.sameOrConflict(winner, dto.min_cohort_size);
        throw new ConflictException(
          'Report policy changed; re-read the latest version',
        );
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_report_policies.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    existing: { min_cohort_size: number },
    minCohortSize: number,
  ) {
    if (existing.min_cohort_size !== minCohortSize) {
      throw new ConflictException(
        'intent_id was already used for another report policy',
      );
    }
    return existing;
  }
}

/** Shared by report builders: the latest suppression version or a refusal. */
export async function requireLatestReportPolicy(
  tx: Prisma.TransactionClient,
  tenantId: string,
) {
  const policy = await tx.university_exam_report_policies.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { policy_version: 'desc' },
    select: { policy_version: true, min_cohort_size: true },
  });
  if (!policy) {
    throw new ConflictException(
      'POLICY_MISSING: no report suppression policy is configured',
    );
  }
  return policy;
}

export const REPORT_SNAPSHOT_OPTIONS = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
} as const;

import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { RecordEligibilityPolicyDto } from './dto/university-exam-eligibility.dto';

export const POLICY_MISSING =
  'POLICY_MISSING: no versioned eligibility policy is configured';

/**
 * FR-014 policy versions. Append-only: each version is the caller's
 * expected_version + 1, a stale writer is refused, and a replayed intent
 * returns the original version.
 */
@Injectable()
export class UniversityExamEligibilityPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async recordPolicy(
    context: UniversityAuthorizationContext,
    dto: RecordEligibilityPolicyDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.findPolicyReplay(tenantId, dto.intent_id);
    if (replay) return this.samePolicyOrConflict(replay, dto);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest =
          await tx.university_exam_eligibility_policy_versions.findFirst({
            where: { tenant_id: tenantId },
            orderBy: { policy_version: 'desc' },
            select: { policy_version: true },
          });
        const current = latest?.policy_version ?? 0;
        if (current !== dto.expected_version) {
          throw new ConflictException(
            'Eligibility policy changed; re-read the latest version',
          );
        }
        return tx.university_exam_eligibility_policy_versions.create({
          data: {
            tenant_id: tenantId,
            policy_version: current + 1,
            rule_refs: [...dto.rule_refs],
            notice_text: dto.notice_text.trim(),
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findPolicyReplay(tenantId, dto.intent_id);
        if (winner) return this.samePolicyOrConflict(winner, dto);
        throw new ConflictException(
          'Eligibility policy changed; re-read the latest version',
        );
      }
      throw error;
    }
  }

  private findPolicyReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_eligibility_policy_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private samePolicyOrConflict(
    existing: { rule_refs: string[]; notice_text: string },
    dto: RecordEligibilityPolicyDto,
  ) {
    const sameRules =
      [...existing.rule_refs].sort().join(',') ===
      [...dto.rule_refs].sort().join(',');
    if (!sameRules || existing.notice_text !== dto.notice_text.trim()) {
      throw new ConflictException(
        'intent_id was already used for another eligibility policy',
      );
    }
    return existing;
  }
}

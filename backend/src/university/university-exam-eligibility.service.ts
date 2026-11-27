import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  AppealExamRestrictionDto,
  RecordExamRestrictionDto,
} from './dto/university-exam-eligibility.dto';
import {
  ACTIVE_RESTRICTION_STATUSES,
  evaluateEligibility,
} from './university-exam-eligibility.helper';

import { POLICY_MISSING } from './university-exam-eligibility-policy.service';

/**
 * FR-014 eligibility. Policies are append-only versions; a restriction binds to
 * the latest policy version, is least-impact, carries notice, and is appealable
 * (appeal moves it to under_appeal, which still applies until decided).
 */
@Injectable()
export class UniversityExamEligibilityService {
  constructor(private readonly prisma: PrismaService) {}

  async recordRestriction(
    context: UniversityAuthorizationContext,
    registrationId: string,
    dto: RecordExamRestrictionDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.findRestrictionReplay(tenantId, dto.intent_id);
    if (replay) return this.sameRestrictionOrConflict(replay, registrationId);

    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
        select: { id: true },
      });
    if (!registration) {
      throw new NotFoundException('Exam registration not found for tenant');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const policy =
          await tx.university_exam_eligibility_policy_versions.findFirst({
            where: { tenant_id: tenantId },
            orderBy: { policy_version: 'desc' },
            select: { policy_version: true },
          });
        if (!policy) throw new ConflictException(POLICY_MISSING);
        return tx.university_exam_restrictions.create({
          data: {
            tenant_id: tenantId,
            registration_id: registrationId,
            policy_version: policy.policy_version,
            restriction_scope: dto.scope,
            restriction_status: 'in_effect',
            notice_text: dto.notice_text.trim(),
            approval_ref: dto.approval_ref.trim(),
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findRestrictionReplay(
          tenantId,
          dto.intent_id,
        );
        if (winner)
          return this.sameRestrictionOrConflict(winner, registrationId);
      }
      throw error;
    }
  }

  async appealRestriction(
    context: UniversityAuthorizationContext,
    restrictionId: string,
    dto: AppealExamRestrictionDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const existing = await this.prisma.university_exam_restrictions.findFirst({
      where: { id: restrictionId, tenant_id: tenantId },
    });
    if (!existing)
      throw new NotFoundException('Restriction not found for tenant');
    if (existing.appeal_intent_id === dto.intent_id) return existing;
    if (existing.restriction_status !== 'in_effect') {
      throw new ConflictException(
        'STATE_CONFLICT: restriction is not appealable in its current state',
      );
    }
    // Conditional update: a racing appeal or lift cannot be overwritten.
    const updated = await this.prisma.university_exam_restrictions.updateMany({
      where: {
        id: restrictionId,
        tenant_id: tenantId,
        restriction_status: 'in_effect',
      },
      data: {
        restriction_status: 'under_appeal',
        appeal_reason: dto.appeal_reason.trim(),
        appealed_by: userId,
        appeal_intent_id: dto.intent_id,
      },
    });
    if (updated.count !== 1) {
      throw new ConflictException(
        'STATE_CONFLICT: restriction changed before the appeal was recorded',
      );
    }
    return this.prisma.university_exam_restrictions.findFirst({
      where: { id: restrictionId, tenant_id: tenantId },
    });
  }

  /** Read-only eligibility outcome for a registration; needs a policy version. */
  async evaluate(
    context: UniversityAuthorizationContext,
    registrationId: string,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
        select: { id: true },
      });
    if (!registration) {
      throw new NotFoundException('Exam registration not found for tenant');
    }
    const policy =
      await this.prisma.university_exam_eligibility_policy_versions.findFirst({
        where: { tenant_id: tenantId },
        orderBy: { policy_version: 'desc' },
        select: { policy_version: true, rule_refs: true },
      });
    if (!policy) throw new ConflictException(POLICY_MISSING);
    const restrictions =
      await this.prisma.university_exam_restrictions.findMany({
        where: {
          tenant_id: tenantId,
          registration_id: registrationId,
          restriction_status: { in: ACTIVE_RESTRICTION_STATUSES },
        },
        orderBy: { created_at: 'asc' },
        select: {
          id: true,
          restriction_scope: true,
          restriction_status: true,
          notice_text: true,
        },
        take: 100,
      });
    return evaluateEligibility(policy, restrictions);
  }

  private findRestrictionReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_restrictions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameRestrictionOrConflict(
    existing: { registration_id: string },
    registrationId: string,
  ) {
    if (existing.registration_id !== registrationId) {
      throw new ConflictException(
        'intent_id was already used for another exam restriction',
      );
    }
    return existing;
  }
}

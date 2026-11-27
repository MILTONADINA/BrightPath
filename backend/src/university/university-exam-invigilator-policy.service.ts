import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { SetInvigilatorPolicyDto } from './dto/university-exam-invigilator-lifecycle.dto';

/**
 * FR-011 acknowledgment policy. Versions append; no policy exists until one is
 * set, and a replacement is refused while none is configured.
 */
@Injectable()
export class UniversityExamInvigilatorPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  /** Record the next policy version; an intent replay returns the stored one. */
  async setPolicy(
    context: UniversityAuthorizationContext,
    dto: SetInvigilatorPolicyDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay =
      await this.prisma.university_exam_invigilator_policies.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (replay) {
      if (replay.acknowledgment_required !== dto.acknowledgment_required) {
        throw new ConflictException(
          'intent_id was already used for another policy',
        );
      }
      return replay;
    }
    const latest =
      await this.prisma.university_exam_invigilator_policies.findFirst({
        where: { tenant_id: tenantId },
        orderBy: { policy_version: 'desc' },
      });
    try {
      return await this.prisma.university_exam_invigilator_policies.create({
        data: {
          tenant_id: tenantId,
          policy_version: (latest?.policy_version ?? 0) + 1,
          acknowledgment_required: dto.acknowledgment_required,
          reason: dto.reason.trim(),
          recorded_by: userId,
          intent_id: dto.intent_id,
        },
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        throw new ConflictException(
          'Acknowledgment policy changed; re-read it',
        );
      }
      throw error;
    }
  }
}

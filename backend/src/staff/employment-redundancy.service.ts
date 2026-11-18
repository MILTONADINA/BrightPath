import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadScopedStaff } from './employment-appeal.helper';
import {
  assertRedundancyPolicyConfigured,
  REDUNDANCY_POLICY_KIND,
  REDUNDANCY_PROPOSAL_EFFECT,
} from './employment-redundancy.rules';
import { RecordRedundancyProposalDto } from './dto/employment-redundancy.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 FR-012: record a redundancy PROPOSAL bound to the published selection
 * policy and the attached consultation, evidence, response, reasons and appeal gates.
 * The proposal has no employment, payroll or custody effect (REDUNDANCY_PROPOSAL_EFFECT).
 */
@Injectable()
export class EmploymentRedundancyService {
  constructor(private prisma: PrismaService) {}

  async propose(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RecordRedundancyProposalDto,
    actorUserId: string,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const staff = await loadScopedStaff(tx, tenantId, scope, staffId);
        if (!staff) throw new BadRequestException('Staff member not found');

        const replay = await tx.employment_redundancy_proposals.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (
            replay.staff_id === staff.id &&
            replay.consultation_ref === dto.consultation_ref &&
            replay.evidence_version_ref === dto.evidence_version_ref &&
            replay.employee_response_ref === dto.employee_response_ref &&
            replay.reasons_ref === dto.reasons_ref &&
            replay.appeal_window_ref === dto.appeal_window_ref
          ) {
            return { proposal: replay, effect: REDUNDANCY_PROPOSAL_EFFECT };
          }
          throw new ConflictException(
            'This redundancy intent was already used for a different proposal',
          );
        }

        const policy = await tx.employment_policy_versions.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: staff.organization_id,
            jurisdiction: dto.jurisdiction,
            policy_kind: REDUNDANCY_POLICY_KIND,
            effective_from: { lte: new Date() },
          },
          orderBy: [{ version_no: 'desc' }],
          select: { id: true },
        });
        assertRedundancyPolicyConfigured(policy);

        const proposal = await tx.employment_redundancy_proposals.create({
          data: {
            tenant_id: tenantId,
            organization_id: staff.organization_id,
            staff_id: staff.id,
            intent_id: dto.intent_id,
            policy_version_id: policy.id,
            consultation_ref: dto.consultation_ref,
            evidence_version_ref: dto.evidence_version_ref,
            employee_response_ref: dto.employee_response_ref,
            reasons_ref: dto.reasons_ref,
            appeal_window_ref: dto.appeal_window_ref,
            proposed_by: actorUserId,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: actorUserId,
            action: 'employment_redundancy.proposed',
            resource_type: 'staff',
            resource_id: staff.id,
            school_id: staff.organization_id,
            changes: {},
            status: 'success',
          },
        });
        return { proposal, effect: REDUNDANCY_PROPOSAL_EFFECT };
      }, SERIALIZABLE);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This redundancy intent was already recorded',
        );
      }
      throw error;
    }
  }
}

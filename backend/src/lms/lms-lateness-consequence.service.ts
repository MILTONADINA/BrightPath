import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES } from '../common/capabilities/lms-assignment-model.capabilities';
import { LmsAssignmentModelConsequenceDto } from './dto/lms-assignment-model.dto';
import {
  intentReused,
  loadAssignmentForStaff,
  raceToNull,
  requireTenantId,
} from './lms-assignment-model-access.helper';
import { lmsRequestDigest } from './lms-policy-write.helper';

export interface LmsConsequenceView {
  id: string;
  lateness_fact_id: string;
  decision: string;
  deduction_points: string | null;
  reason: string;
  decided_at: string;
}

type ConsequenceRow = Prisma.lms_lateness_consequencesGetPayload<object>;

const toView = (c: ConsequenceRow): LmsConsequenceView => ({
  id: c.id,
  lateness_fact_id: c.lateness_fact_id,
  decision: c.decision,
  deduction_points: c.deduction_points?.toString() ?? null,
  reason: c.reason,
  decided_at: c.decided_at.toISOString(),
});

/**
 * US-65.5 / FR-005: the only way a late-work consequence exists. A penalty is its own
 * authorized decision bound to a lateness fact, never a column on the submission or the
 * assignment; 'none' is the explicit no-treatment value (LB-07). The decision is audited
 * in the same transaction and a replay returns the stored decision.
 */
@Injectable()
export class LmsLatenessConsequenceService {
  constructor(private readonly prisma: PrismaService) {}

  async decide(
    userId: string,
    assignmentId: string,
    factId: string,
    dto: LmsAssignmentModelConsequenceDto,
    roleRows: readonly ActorRoleRow[],
  ): Promise<LmsConsequenceView> {
    const tenantId = await requireTenantId(this.prisma, userId);
    const assignment = await loadAssignmentForStaff(
      this.prisma,
      tenantId,
      assignmentId,
      roleRows,
    );
    const digest = lmsRequestDigest('consequence', assignmentId, {
      fact_id: factId,
      decision: dto.decision,
      deduction_points: dto.deduction_points,
      reason: dto.reason.trim(),
    });
    const prior = await this.prisma.lms_lateness_consequences.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        prior.assignment_id !== assignmentId ||
        prior.request_digest !== digest
      ) {
        throw intentReused();
      }
      return toView(prior);
    }
    const fact = await this.prisma.lms_lateness_facts.findFirst({
      where: { id: factId, tenant_id: tenantId, assignment_id: assignmentId },
      select: { id: true, is_late: true },
    });
    if (!fact) throw new NotFoundException('Lateness fact not found');
    this.assertDecisionShape(dto, fact.is_late);
    const created = await raceToNull(() =>
      this.prisma.$transaction(async (tx) => {
        const row = await tx.lms_lateness_consequences.create({
          data: {
            tenant_id: tenantId,
            assignment_id: assignmentId,
            lateness_fact_id: fact.id,
            decision: dto.decision,
            deduction_points:
              dto.decision === 'deduction'
                ? new Prisma.Decimal(dto.deduction_points as string)
                : null,
            decided_by: userId,
            authority: LMS_ASSIGNMENT_MODEL_CAPABILITIES.LATENESS_DECIDE,
            reason: dto.reason.trim(),
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            school_id: assignment.organization_id ?? null,
            action: 'LMS_LATENESS_CONSEQUENCE_DECIDED',
            resource_type: 'LmsLatenessFact',
            resource_id: fact.id,
            changes: { decision: dto.decision },
            status: 'success',
          },
        });
        return row;
      }),
    );
    if (!created) {
      const raced = await this.prisma.lms_lateness_consequences.findFirst({
        where: { tenant_id: tenantId, lateness_fact_id: fact.id },
      });
      if (raced && raced.request_digest === digest) return toView(raced);
      throw new DomainException(
        ErrorCode.ASSIGNMENT_VERSION_CONFLICT,
        'A consequence was already decided for this lateness fact.',
      );
    }
    return toView(created);
  }

  private assertDecisionShape(
    dto: LmsAssignmentModelConsequenceDto,
    isLate: boolean,
  ): void {
    const failing: Array<{ input: string; reason: string }> = [];
    if (!isLate)
      failing.push({ input: 'decision', reason: 'fact_is_not_late' });
    if (dto.decision === 'deduction') {
      if (dto.deduction_points === undefined) {
        failing.push({ input: 'deduction_points', reason: 'required' });
      } else if (!new Prisma.Decimal(dto.deduction_points).gt(0)) {
        failing.push({ input: 'deduction_points', reason: 'not_positive' });
      }
    } else if (dto.deduction_points !== undefined) {
      failing.push({ input: 'deduction_points', reason: 'wrong_for_decision' });
    }
    if (failing.length > 0) {
      throw new DomainException(
        ErrorCode.ASSIGNMENT_POLICY_INVALID,
        'The decision is not valid for this lateness fact.',
        { failing_inputs: failing },
      );
    }
  }
}

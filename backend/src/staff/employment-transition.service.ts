import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  staffOrganizationScopeWhere,
  staffTenantRelationWhere,
} from './staff-organization-scope.helper';
import {
  assertEmploymentTransitionAllowed,
  replayTransitionOrConflict,
  staffExitDataFor,
  toIsoDate,
} from './employment-transition.rules';
import { CreateEmploymentTransitionDto } from './dto/employment-transition.dto';
import {
  assertExitFenceable,
  EmploymentExitFenceTrigger,
} from './employment-exit-fence.helper';
import { loadBoundContractTerms } from './employment-transition-contract.helper';

/**
 * feature-16 US-16.5: one append-only fact, the dated HR column and a value-free
 * audit row in one serializable transaction (FR-023), refused first when the
 * fence would refuse (FR-008 preflight). The recorded exit then drives the
 * fence; a replayed intent returns the stored fact and re-drives it.
 */
@Injectable()
export class EmploymentTransitionService {
  constructor(
    private prisma: PrismaService,
    @Inject(EmploymentExitFenceTrigger)
    private exitFence: Pick<EmploymentExitFenceTrigger, 'fromTransition'>,
  ) {}

  async record(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CreateEmploymentTransitionDto,
    actorUserId: string,
  ) {
    let transition: Awaited<ReturnType<typeof this.recordInTransaction>>;
    try {
      transition = await this.prisma.$transaction(
        (tx) =>
          this.recordInTransaction(
            tx,
            staffId,
            tenantId,
            scope,
            dto,
            actorUserId,
          ),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This employment transition intent was already recorded',
        );
      }
      throw error;
    }
    // FR-008 (CTO ruling 2026-12-18): fence every access; refusals propagate.
    await this.exitFence.fromTransition({
      tenantId,
      actorUserId,
      staffId,
      scope,
      intentId: dto.intent_id,
      transitionType: dto.transition_type,
      effectiveDate: dto.effective_date,
    });
    return transition;
  }

  private async recordInTransaction(
    tx: Prisma.TransactionClient,
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CreateEmploymentTransitionDto,
    actorUserId: string,
  ) {
    const staff = await tx.staff.findFirst({
      where: {
        id: staffId,
        tenant_id: tenantId,
        deleted_at: null,
        ...staffTenantRelationWhere(
          tenantId,
          staffOrganizationScopeWhere(scope),
        ),
      },
      select: {
        id: true,
        organization_id: true,
        contract_end_date: true,
        user_id: true,
      },
    });
    if (!staff) throw new BadRequestException('Staff member not found');

    const replay = await tx.employment_transitions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return replayTransitionOrConflict(replay, staffId, dto);

    const effectiveDate = new Date(`${dto.effective_date}T00:00:00.000Z`);
    const policy = await tx.employment_policy_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: staff.organization_id,
        jurisdiction: dto.jurisdiction,
        policy_kind: dto.transition_type,
        effective_from: { lte: effectiveDate },
      },
      orderBy: [{ version_no: 'desc' }],
      select: { id: true, rules: true },
    });

    assertEmploymentTransitionAllowed({
      transitionType: dto.transition_type,
      effectiveDate: dto.effective_date,
      verifiedIntent: dto.verified_intent === true,
      recordedBy: actorUserId,
      verifiedBy: dto.verified_by ?? null,
      staff: { contract_end_date: staff.contract_end_date },
      boundTerms:
        dto.transition_type === 'contract_end'
          ? await loadBoundContractTerms(
              tx,
              tenantId,
              staff.organization_id,
              staff.id,
            )
          : null,
      policy,
    });
    const fenceInput = { tenantId, actorUserId, scope, staff };
    await assertExitFenceable(tx, { ...fenceInput, intentId: dto.intent_id });

    const transition = await tx.employment_transitions.create({
      data: {
        tenant_id: tenantId,
        organization_id: staff.organization_id,
        staff_id: staff.id,
        transition_type: dto.transition_type,
        intent_id: dto.intent_id,
        effective_date: effectiveDate,
        policy_version_id: policy!.id,
        evidence_ref: dto.evidence_ref,
        recorded_by: actorUserId,
        verified_by: dto.verified_by ?? null,
      },
    });

    const exitData = staffExitDataFor(dto.transition_type, effectiveDate);
    if (Object.keys(exitData).length > 0) {
      await tx.staff.updateMany({
        where: { id: staff.id, tenant_id: tenantId, deleted_at: null },
        data: { ...exitData, updated_at: new Date() },
      });
    }

    // Audit fact carries type, date and policy reference only. Evidence refs,
    // verifiers' notes and compensation values are never copied here.
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: `employment_transition.${dto.transition_type}`,
        resource_type: 'staff',
        resource_id: staff.id,
        school_id: staff.organization_id,
        changes: {
          transition_type: dto.transition_type,
          effective_date: toIsoDate(effectiveDate),
          policy_version_id: policy!.id,
        },
        status: 'success',
      },
    });

    return transition;
  }
}

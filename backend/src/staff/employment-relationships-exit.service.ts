import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { exitCancellable } from '../common/graph-employment-relationships-policy-helper';
import {
  type EmploymentTx,
  loadScopedEmployment,
  mapEmploymentWriteError,
  replayOrRefuse,
  SERIALIZABLE,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import type {
  EmploymentRelationshipsCancelExitDto,
  EmploymentRelationshipsExitDto,
} from './dto/employment-relationships.dto';

/**
 * BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001: an exit is a durable, cancellable
 * security transition with an effective instant. Scheduling or cancelling it
 * changes NO grant, session, employment history or academic/financial record.
 * Fencing at the boundary belongs to the grant/session workflow (Feature 21),
 * which this service never calls as a side effect.
 */
@Injectable()
export class EmploymentRelationshipsExitService {
  constructor(private readonly prisma: PrismaService) {}

  async schedule(
    tenantId: string,
    scope: ActorOrganizationScope,
    employmentId: string,
    dto: EmploymentRelationshipsExitDto,
    actorId: string,
    now: Date = new Date(),
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) => this.scheduleIn(tx, tenantId, scope, employmentId, dto, actorId, now),
        SERIALIZABLE,
      );
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }

  async cancel(
    tenantId: string,
    scope: ActorOrganizationScope,
    employmentId: string,
    dto: EmploymentRelationshipsCancelExitDto,
    actorId: string,
    now: Date = new Date(),
  ) {
    return this.prisma.$transaction(async (tx) => {
      const replay = await tx.hr_exit_transitions.findFirst({
        where: { tenant_id: tenantId, cancel_intent_id: dto.intent_id, ...requiredOrganizationRecordScopeWhere(scope) },
      });
      if (replay) return replayOrRefuse(replay, replay.employment_id === employmentId);

      const employment = await loadScopedEmployment(tx, tenantId, scope, employmentId);
      const scheduled = await tx.hr_exit_transitions.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: employment.organization_id,
          employment_id: employment.id,
          state: 'scheduled',
        },
      });
      if (!scheduled || !exitCancellable({ state: 'scheduled', effective_at: scheduled.effective_at }, now)) {
        throw new DomainException(
          ErrorCode.EMPLOYMENT_EXIT_NOT_CANCELLABLE,
          'There is no scheduled exit that can still be cancelled',
        );
      }
      const moved = await tx.hr_exit_transitions.updateMany({
        where: {
          id: scheduled.id,
          tenant_id: tenantId,
          organization_id: employment.organization_id,
          state: 'scheduled',
        },
        data: {
          state: 'cancelled',
          cancelled_at: now,
          cancelled_by: actorId,
          cancel_intent_id: dto.intent_id,
          cancel_reason: dto.reason,
        },
      });
      if (moved.count !== 1) {
        throw new DomainException(ErrorCode.EMPLOYMENT_EXIT_NOT_CANCELLABLE, 'The exit changed; reload and try again');
      }
      await writeEmploymentAudit(tx, {
        tenantId,
        organizationId: employment.organization_id,
        actorId,
        action: 'employment.exit.cancel',
        resourceType: 'hr_exit_transition',
        resourceId: scheduled.id,
      });
      return { ...scheduled, state: 'cancelled', cancelled_at: now, cancelled_by: actorId };
    }, SERIALIZABLE);
  }

  private async scheduleIn(
    tx: EmploymentTx,
    tenantId: string,
    scope: ActorOrganizationScope,
    employmentId: string,
    dto: EmploymentRelationshipsExitDto,
    actorId: string,
    now: Date,
  ) {
    const replay = await tx.hr_exit_transitions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id, ...requiredOrganizationRecordScopeWhere(scope) },
    });
    const effectiveAt = new Date(dto.effective_at);
    if (replay) {
      return replayOrRefuse(
        replay,
        replay.employment_id === employmentId &&
          replay.effective_at.getTime() === effectiveAt.getTime(),
      );
    }
    const employment = await loadScopedEmployment(tx, tenantId, scope, employmentId);
    if (employment.status !== 'active') throw this.notSchedulable();
    if (Number.isNaN(effectiveAt.getTime()) || effectiveAt.getTime() < now.getTime()) {
      throw new DomainException(
        ErrorCode.EMPLOYMENT_PERIOD_INVALID,
        'The exit instant must be now or in the future',
      );
    }
    const existing = await tx.hr_exit_transitions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: employment.organization_id,
        employment_id: employment.id,
        state: 'scheduled',
      },
      select: { id: true },
    });
    if (existing) throw this.notSchedulable();

    const transition = await tx.hr_exit_transitions.create({
      data: {
        tenant_id: tenantId,
        organization_id: employment.organization_id,
        employment_id: employment.id,
        intent_id: dto.intent_id,
        effective_at: effectiveAt,
        state: 'scheduled',
        reason: dto.reason,
        actor_id: actorId,
      },
    });
    await writeEmploymentAudit(tx, {
      tenantId,
      organizationId: employment.organization_id,
      actorId,
      action: 'employment.exit.schedule',
      resourceType: 'hr_exit_transition',
      resourceId: transition.id,
      changes: { effective_at: effectiveAt.toISOString() },
    });
    return transition;
  }

  private notSchedulable(): DomainException {
    return new DomainException(
      ErrorCode.EMPLOYMENT_EXIT_CONFLICT,
      'An exit is already scheduled or the employment is not active',
    );
  }
}

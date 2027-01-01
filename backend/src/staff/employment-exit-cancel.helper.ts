import { ForbiddenException } from '@nestjs/common';
import { EMPLOYMENT_CAPABILITIES } from '../common/capabilities/employment-relationships.capabilities';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { exitCancellable } from '../common/graph-employment-relationships-policy-helper';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import type { EmploymentRelationshipsCancelExitDto } from './dto/employment-relationships.dto';
import {
  type EmploymentTx,
  loadScopedEmployment,
  replayOrRefuse,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import {
  type EmploymentActor,
  fenceEmploymentWrite,
  isOwnStaffRecord,
  ownCaseRefused,
} from './employment-write-fence.helper';

async function fencedEmployment(
  tx: EmploymentTx,
  actor: EmploymentActor,
  scope: ActorOrganizationScope,
  employmentId: string,
) {
  const employment = await loadScopedEmployment(
    tx,
    actor.tenantId,
    scope,
    employmentId,
  );
  await fenceEmploymentWrite(
    tx,
    actor,
    employment.organization_id,
    EMPLOYMENT_CAPABILITIES.EXIT_SCHEDULE,
  );
  return employment;
}

export async function cancelExitIn(
  tx: EmploymentTx,
  actor: EmploymentActor,
  scope: ActorOrganizationScope,
  employmentId: string,
  dto: EmploymentRelationshipsCancelExitDto,
  now: Date,
) {
  const { tenantId, actorId } = actor;
  const { employment, scheduled, replay } = await beforeWrite(async () => {
    const employment = await decidableEmployment(
      tx,
      actor,
      scope,
      employmentId,
    );
    const replay = await tx.hr_exit_transitions.findFirst({
      where: {
        tenant_id: tenantId,
        cancel_intent_id: dto.intent_id,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    });
    if (replay) {
      replayOrRefuse(
        replay,
        replay.employment_id === employmentId &&
          replay.cancelled_by === actorId &&
          replay.cancel_reason === dto.reason,
      );
      return { employment, scheduled: replay, replay };
    }
    const scheduled = await cancellable(tx, actor, employment, now);
    return { employment, scheduled, replay: null };
  });
  if (replay) return { ...replay, acted_by: actorId };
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
    throw new DomainException(
      ErrorCode.EMPLOYMENT_EXIT_NOT_CANCELLABLE,
      'The exit changed; reload and try again',
    );
  }
  await writeEmploymentAudit(tx, {
    tenantId,
    organizationId: employment.organization_id,
    actorId,
    action: 'employment.exit.cancel',
    resourceType: 'hr_exit_transition',
    resourceId: scheduled.id,
  });
  return {
    ...scheduled,
    state: 'cancelled',
    cancelled_at: now,
    cancelled_by: actorId,
    acted_by: actorId,
  };
}

/** The fenced employment, refused when it is the caller's own. */
export async function decidableEmployment(
  tx: EmploymentTx,
  actor: EmploymentActor,
  scope: ActorOrganizationScope,
  employmentId: string,
) {
  const employment = await fencedEmployment(tx, actor, scope, employmentId);
  if (
    await isOwnStaffRecord(
      tx,
      actor.tenantId,
      [employment.staff_id],
      actor.actorId,
    )
  )
    throw ownCaseRefused();
  return employment;
}

async function cancellable(
  tx: EmploymentTx,
  actor: EmploymentActor,
  employment: { id: string; organization_id: string; staff_id: string },
  now: Date,
) {
  const scheduled = await tx.hr_exit_transitions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: employment.organization_id,
      employment_id: employment.id,
      state: 'scheduled',
    },
  });
  if (
    !scheduled ||
    !exitCancellable(
      { state: 'scheduled', effective_at: scheduled.effective_at },
      now,
    )
  )
    throw notCancellable();
  if (scheduled.actor_id === actor.actorId) {
    throw new ForbiddenException({
      code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
      message: 'Whoever scheduled this exit cannot cancel it.',
    });
  }
  return scheduled;
}

function notCancellable(): DomainException {
  return new DomainException(
    ErrorCode.EMPLOYMENT_EXIT_NOT_CANCELLABLE,
    'There is no scheduled exit that can still be cancelled',
  );
}

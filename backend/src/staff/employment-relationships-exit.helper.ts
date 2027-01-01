import { ForbiddenException } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type EmploymentTx,
  loadScopedEmployment,
  replayOrRefuse,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import type { EmploymentRelationshipsExitDto } from './dto/employment-relationships.dto';

/** The route's body; offboarding names no read version. */
export type ExitRequest = Omit<
  EmploymentRelationshipsExitDto,
  'expected_version'
> & { expected_version?: number };

/** EmploymentRelationshipsExitService.schedule, run inside its serializable transaction. */
export async function scheduleExitIn(
  tx: EmploymentTx,
  tenantId: string,
  scope: ActorOrganizationScope,
  employmentId: string,
  dto: ExitRequest,
  actorId: string,
  now: Date,
) {
  const checked = await beforeWrite(async () => {
    const replay = await tx.hr_exit_transitions.findFirst({
      where: {
        tenant_id: tenantId,
        intent_id: dto.intent_id,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    });
    const effectiveAt = new Date(dto.effective_at);
    if (replay) {
      return {
        replayed: replayOrRefuse(
          replay,
          replay.employment_id === employmentId &&
            replay.effective_at.getTime() === effectiveAt.getTime() &&
            // The HR route also binds the person and the reason to the intent.
            (dto.expected_version === undefined ||
              (replay.actor_id === actorId && replay.reason === dto.reason)),
        ),
        effectiveAt,
      };
    }
    const employment = await loadScopedEmployment(
      tx,
      tenantId,
      scope,
      employmentId,
    );
    await assertNotAuthor(tx, tenantId, employment, actorId);
    if (
      dto.expected_version !== undefined &&
      employment.current_version !== dto.expected_version
    ) {
      throw new DomainException(
        ErrorCode.EMPLOYMENT_VERSION_CONFLICT,
        'The record changed while you were reading it; reload and try again',
      );
    }
    if (employment.status !== 'active') throw notSchedulable();
    if (
      Number.isNaN(effectiveAt.getTime()) ||
      effectiveAt.getTime() < now.getTime()
    ) {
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
    if (existing) throw notSchedulable();

    return { replayed: null, effectiveAt, employment };
  });
  if (checked.replayed) return checked.replayed;
  const { effectiveAt, employment } = checked as {
    effectiveAt: Date;
    employment: Awaited<ReturnType<typeof loadScopedEmployment>>;
  };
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
    changes: {
      effective_at: effectiveAt.toISOString(),
      transition_ref: transition.id,
      scope: scope.tenantWide ? 'tenant' : 'school',
    },
  });
  return transition;
}

/**
 * CAP-EXIT: whoever recorded or changed an employment does not end it. One
 * matching version is enough, so the read never depends on a page.
 */
async function assertNotAuthor(
  tx: EmploymentTx,
  tenantId: string,
  employment: { id: string; organization_id: string; created_by: string },
  actorId: string,
): Promise<void> {
  const own =
    employment.created_by === actorId ||
    (await tx.hr_employment_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: employment.organization_id,
        employment_id: employment.id,
        actor_id: actorId,
      },
      select: { id: true },
    }));
  if (own) {
    throw new ForbiddenException({
      code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
      message:
        'Whoever recorded or changed this employment cannot schedule its end.',
    });
  }
}

export function notSchedulable(): DomainException {
  return new DomainException(
    ErrorCode.EMPLOYMENT_EXIT_CONFLICT,
    'An exit is already scheduled or the employment is not active',
  );
}

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementCaseRouteDto } from './dto/placement-case.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';
import { PlacementCaseKind } from './tvet-placement-case-catalogue';
import {
  assertRouteAllowed,
  emitPlacementCaseSignal,
  loadPlacementForCase,
  refuseCase,
} from './tvet-placement-case-scope.helper';

const OPERATION = 'placement.case.route';
/** The only FR-012 outcomes a recovery may route to: completion is never one. */
const RECOVERY_OUTCOMES = ['incomplete', 'terminated'];

type Args = {
  caseId: string;
  tenantId: string;
  actorId: string;
  input: PlacementCaseRouteDto;
  organizationScope?: ActorOrganizationScope;
};

/** Whether the route closes the case; refuses a close the route cannot make. */
function closesCase(
  kind: PlacementCaseKind,
  input: PlacementCaseRouteDto,
): boolean {
  if (
    input.route === 'explicit_incomplete' ||
    input.route === 'truthful_loss'
  ) {
    return true;
  }
  if (!input.close) return false;
  if (input.route !== 'review' || kind === 'unsafe_placement') {
    throw refuseCase(
      OPERATION,
      ErrorCode.PLACEMENT_CASE_ROUTE_INVALID,
      'Only a review may close a case, and an unsafe placement closes only through an explicit incomplete or terminated outcome',
      { kind, route: input.route },
    );
  }
  return true;
}

/** explicit_incomplete links a recorded incomplete or terminated outcome of this placement. */
async function assertRecoveryOutcome(
  prisma: PrismaService,
  tenantId: string,
  placementId: string,
  input: PlacementCaseRouteDto,
): Promise<void> {
  const outcomeId = input.outcome_id ?? null;
  if ((input.route === 'explicit_incomplete') !== (outcomeId !== null)) {
    throw new BadRequestException(
      'outcome_id is required for explicit_incomplete and refused otherwise',
    );
  }
  if (outcomeId === null) return;
  const outcome = await prisma.placement_outcomes.findFirst({
    where: { id: outcomeId, tenant_id: tenantId, placement_id: placementId },
    select: { outcome_kind: true },
  });
  if (!outcome)
    throw new BadRequestException(
      'outcome_id is not an outcome of this placement',
    );
  if (!RECOVERY_OUTCOMES.includes(outcome.outcome_kind)) {
    throw refuseCase(
      OPERATION,
      ErrorCode.PLACEMENT_CASE_ROUTE_INVALID,
      'A recovery routes only to an incomplete or terminated outcome, never to completion',
      { outcome_kind: outcome.outcome_kind },
    );
  }
}

function sameRoute(
  stored: {
    route: string;
    base_case_version: number;
    reason: string;
    outcome_id: string | null;
    closes_case: boolean;
    decided_by: string;
  },
  input: PlacementCaseRouteDto,
  actorId: string,
): boolean {
  return (
    stored.route === input.route &&
    stored.base_case_version === input.base_case_version &&
    stored.reason === input.reason &&
    stored.outcome_id === (input.outcome_id ?? null) &&
    stored.decided_by === actorId &&
    stored.closes_case ===
      (input.route === 'explicit_incomplete' ||
        input.route === 'truthful_loss' ||
        input.close === true)
  );
}

/**
 * feature-92 FR-015 / FR-017: append the human-chosen recovery route of a case.
 * The route must be one of the case kind's catalogue routes; automation never
 * picks one. Capability-gated (deny by default, scope = route), idempotent by
 * intent_id, compare-and-set on the case version, audited in the same
 * transaction. No route completes a placement: explicit_incomplete only links
 * an FR-012 incomplete or terminated outcome recorded by the configured
 * authority, and an unsafe placement stays suspended until that outcome.
 */
export async function routePlacementCase(
  prisma: PrismaService,
  audit: AuditService,
  grants: PlacementGrantSource,
  args: Args,
) {
  const { caseId, tenantId, actorId, input } = args;
  const found = await prisma.placement_cases.findFirst({
    where: { id: caseId, tenant_id: tenantId },
  });
  if (!found) throw new NotFoundException('Placement case not found');
  const placement = await loadPlacementForCase(prisma, grants, {
    placementId: found.placement_id,
    tenantId,
    actorId,
    capability: 'placement.case.route',
    capabilityScope: input.route,
    organizationScope: args.organizationScope,
  });
  if (placement.organizationId !== found.organization_id) {
    throw new NotFoundException('Placement case not found');
  }
  const intentWhere = {
    tenant_id: tenantId,
    case_id: caseId,
    intent_id: input.intent_id,
  };
  const replay = await prisma.placement_case_routes.findFirst({
    where: intentWhere,
  });
  if (replay)
    return replayOrIntentConflict(replay, sameRoute(replay, input, actorId));

  const kind = found.kind as PlacementCaseKind;
  if (found.state === 'closed') {
    throw refuseCase(
      OPERATION,
      ErrorCode.PLACEMENT_CASE_NOT_OPEN,
      'The case is closed',
    );
  }
  assertRouteAllowed(kind, input.route, OPERATION);
  if (found.case_version !== input.base_case_version) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'The case changed since it was read',
      { currentVersion: found.case_version },
    );
  }
  const closes = closesCase(kind, input);
  await assertRecoveryOutcome(prisma, tenantId, found.placement_id, input);
  const nextState = closes ? 'closed' : 'routed';

  try {
    const created = await prisma.$transaction(async (tx) => {
      const claim = await tx.placement_cases.updateMany({
        where: {
          id: caseId,
          tenant_id: tenantId,
          organization_id: found.organization_id,
          case_version: input.base_case_version,
          state: { not: 'closed' },
        },
        data: {
          state: nextState,
          case_version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      if (claim.count === 0) {
        throw new DomainException(
          ErrorCode.WORKFLOW_VERSION_STALE,
          'The case changed since it was read',
        );
      }
      const row = await tx.placement_case_routes.create({
        data: {
          tenant_id: tenantId,
          organization_id: found.organization_id,
          case_id: caseId,
          route: input.route,
          base_case_version: input.base_case_version,
          outcome_id: input.outcome_id ?? null,
          closes_case: closes,
          reason: input.reason,
          decided_by: actorId,
          intent_id: input.intent_id,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'UPDATE',
          resourceType: 'placement_case',
          resourceId: caseId,
          changes: {
            event: closes
              ? 'placement.recovery_closed'
              : 'placement.recovery_routed',
            route: input.route,
            route_id: row.id,
            state: nextState,
            base_case_version: input.base_case_version,
            outcome_id: input.outcome_id ?? null,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return row;
    });
    emitPlacementCaseSignal(closes ? 'closed' : 'routed', {
      caseId,
      placementId: found.placement_id,
      kind,
      state: nextState,
      route: input.route,
    });
    return created;
  } catch (err) {
    const prior = await prisma.placement_case_routes.findFirst({
      where: intentWhere,
    });
    if (prior)
      return replayOrIntentConflict(prior, sameRoute(prior, input, actorId));
    if (err instanceof DomainException) throw err;
    throw new ConflictException(
      'The case route could not be recorded; reload and retry',
    );
  }
}

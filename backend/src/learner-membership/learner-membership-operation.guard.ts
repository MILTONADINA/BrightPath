import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  admitLegacyProgressionRequest,
  LEGACY_PROGRESSION_ROUTES,
  LEGACY_TRANSITION_STATUS_VALUES,
  legacyRouteFor,
  releaseOperationDisabled,
} from '../enrollments/legacy-progression-release.guard';
import {
  InjectLearnerMembershipEnabledOperations,
  LEARNER_MEMBERSHIP_OPERATION_KEY,
  LearnerMembershipOperationId,
} from './learner-membership-operations';

/**
 * Fails closed before any domain read (FR-005, O-53-4): an operation that the
 * release profile does not admit answers the registered 404
 * RELEASE.OPERATION.DISABLED. A handler without @LearnerMembershipOperation is
 * refused too (no implicit admit).
 */
@Injectable()
export class LearnerMembershipOperationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectLearnerMembershipEnabledOperations()
    private readonly enabled: ReadonlySet<LearnerMembershipOperationId>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<
      LearnerMembershipOperationId | undefined
    >(LEARNER_MEMBERSHIP_OPERATION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (operation !== undefined && this.enabled.has(operation)) return true;
    throw releaseOperationDisabled();
  }
}

export { releaseOperationDisabled };

/**
 * Global guard (registered as APP_GUARD by LearnerMembershipModule) for the
 * legacy enrolment/student routes whose success path would promote, graduate
 * or transfer a learner outside a reasoned decision (FR-005, Rollout step 4).
 * Global guards run before every controller guard, so the disabled response is
 * answered before any school-scope guard reads the database. It also covers
 * POST /enrollments/:id/transfer and /:id/complete, whose controller is at its
 * line cap and carries no per-handler guard yet (see the stage wiring notes).
 * Every non-legacy route passes through untouched; the per-handler
 * LegacyProgressionReleaseGuard applies the same decision.
 */
@Injectable()
export class LegacyMembershipTransitionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const request = context
      .switchToHttp()
      .getRequest<{
        method?: string;
        route?: { path?: string };
        body?: unknown;
      }>();
    if (!legacyRouteFor(request?.method ?? '', request?.route?.path ?? '')) {
      return true;
    }
    return admitLegacyProgressionRequest(request);
  }
}

export {
  LEGACY_PROGRESSION_ROUTES as LEGACY_MEMBERSHIP_ROUTES,
  LEGACY_TRANSITION_STATUS_VALUES,
};

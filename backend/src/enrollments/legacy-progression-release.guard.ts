import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
  type LearnerMembershipOperationId,
} from '../learner-membership/learner-membership-operations';

/**
 * Feature 22 FR-005 (BP-RELEASE-AC-001), legacy half. The live enrolment and
 * student routes below would promote, graduate or transfer a learner by a bare
 * row write, outside a reasoned, versioned human decision (FR-009). None of the
 * feature-22 rows is admitted by FIRST_SCHOOL_PORTAL_V1, so each answers the
 * registered disabled response (404 RELEASE.OPERATION.DISABLED) before any
 * domain read. Withdrawal (owned by BPA-DOMAIN-PERSISTENCE) is not listed.
 *
 * Applied with @UseGuards on exactly the legacy handlers (listed FIRST so it
 * runs before school-scope guards that read the database). The guard has no
 * constructor dependency, so every module that hosts such a handler can
 * instantiate it without importing LearnerMembershipModule.
 */
export const LEGACY_PROGRESSION_ROUTES: readonly {
  method: string;
  suffix: string;
  operation: LearnerMembershipOperationId;
}[] = [
  {
    method: 'POST',
    suffix: '/enrollments/promote',
    operation: 'LEGACY_ENROLLMENT_PROMOTE',
  },
  {
    method: 'POST',
    suffix: '/enrollments/batch-promote',
    operation: 'LEGACY_ENROLLMENT_BATCH_PROMOTE',
  },
  {
    method: 'POST',
    suffix: '/enrollments/:id/transfer',
    operation: 'LEGACY_ENROLLMENT_TRANSFER',
  },
  {
    method: 'POST',
    suffix: '/enrollments/:id/complete',
    operation: 'LEGACY_ENROLLMENT_COMPLETE',
  },
  {
    method: 'PATCH',
    suffix: '/students/:id/status',
    operation: 'LEGACY_STUDENT_STATUS_TRANSITION',
  },
];

/**
 * Student status values that would record a promotion, graduation or transfer
 * by a bare status write (STUDENT_STATUSES holds graduated and transferred; the
 * others are refused too in case a later DTO widens the vocabulary).
 */
export const LEGACY_TRANSITION_STATUS_VALUES: ReadonlySet<string> = new Set([
  'graduated',
  'transferred',
  'promoted',
  'completed',
  'alumni',
]);

export function releaseOperationDisabled(): DomainException {
  const error = new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled for this release.',
  );
  // Raised before any read or write: the shared IdempotencyInterceptor may
  // release the key instead of holding it as INDETERMINATE (FR-003).
  Object.defineProperty(error, 'provenNoEffect', {
    value: true,
    enumerable: false,
  });
  return error;
}

type LegacyRequest = {
  method?: string;
  route?: { path?: string };
  body?: unknown;
};

export function legacyRouteFor(method: string, path: string) {
  const upper = method.toUpperCase();
  return LEGACY_PROGRESSION_ROUTES.find(
    (route) => route.method === upper && path.endsWith(route.suffix),
  );
}

export function isLegacyTransitionStatus(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const status = (body as Record<string, unknown>).status;
  return (
    typeof status === 'string' &&
    LEGACY_TRANSITION_STATUS_VALUES.has(status.trim().toLowerCase())
  );
}

/**
 * Decides one legacy request: true passes it through, otherwise the disabled
 * response is thrown. A route this guard is attached to but does not recognise
 * is refused (fail closed: the guard is only ever placed on legacy handlers).
 */
export function admitLegacyProgressionRequest(
  request: LegacyRequest,
  enabled: ReadonlySet<LearnerMembershipOperationId> = ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
): true {
  const method = (request?.method ?? '').toUpperCase();
  const route =
    legacyRouteFor(method, request?.route?.path ?? '') ??
    // Without a resolved route pattern the only PATCH this guard sits on is the
    // student status write; any other unrecognised request is refused.
    (method === 'PATCH' ? LEGACY_PROGRESSION_ROUTES[4] : undefined);
  if (!route) throw releaseOperationDisabled();
  if (
    route.operation === 'LEGACY_STUDENT_STATUS_TRANSITION' &&
    !isLegacyTransitionStatus(request.body)
  ) {
    return true;
  }
  if (enabled.has(route.operation)) return true;
  throw releaseOperationDisabled();
}

@Injectable()
export class LegacyProgressionReleaseGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    return admitLegacyProgressionRequest(
      context.switchToHttp().getRequest<LegacyRequest>(),
    );
  }
}

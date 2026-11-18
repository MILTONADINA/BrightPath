import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiExtension,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  idempotencyKeyRequired,
  provenNoEffect,
} from './learner-membership-errors.helper';
import {
  LEARNER_MEMBERSHIP_OPERATION_CATALOGUE,
  LearnerMembershipEffect,
  LearnerMembershipOperation,
  type LearnerMembershipOperationId,
} from './learner-membership-operations';

/** Swagger extension keys that publish the operation vocabulary (FR-008). */
export const LEARNER_MEMBERSHIP_OPERATION_EXTENSION = 'x-brightpath-operation';
export const LEARNER_MEMBERSHIP_CAPABILITIES_EXTENSION =
  'x-brightpath-capabilities';
export const LEARNER_MEMBERSHIP_EFFECT_EXTENSION = 'x-brightpath-effect';

/** Client-generated key: 8 to 128 URL-safe characters (a UUID fits). */
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

type HeaderRequest = {
  headers?: Record<string, string | string[] | undefined>;
};

/** The Idempotency-Key the shared interceptor will bind, or null when unusable. */
export function readIdempotencyKey(request: HeaderRequest): string | null {
  const raw =
    request.headers?.['idempotency-key'] ??
    request.headers?.['x-idempotency-key'];
  const key = Array.isArray(raw) ? raw[0] : raw;
  return typeof key === 'string' && IDEMPOTENCY_KEY_PATTERN.test(key)
    ? key
    : null;
}

/**
 * FR-003: an effectful feature-22 route is always bound to the shared
 * IdempotencyInterceptor. That interceptor engages only when the request
 * carries an Idempotency-Key, so this guard refuses a mutation without one
 * (400, nothing written). With the key present the interceptor reserves it
 * durably before the handler runs, replays the stored response for the same
 * key and request, answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST
 * for a different request, and keeps an unknown outcome as 409
 * IDEMPOTENCY_OUTCOME_INDETERMINATE instead of running the effect again.
 * It runs after the class-level release gate, so a disabled operation still
 * answers RELEASE.OPERATION.DISABLED first.
 */
@Injectable()
export class LearnerMembershipIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<HeaderRequest>();
    if (readIdempotencyKey(request) === null) {
      throw provenNoEffect(idempotencyKeyRequired());
    }
    return true;
  }
}

/**
 * Declares one feature-22 route from the operation catalogue: the admitted
 * operation id, its effect cardinality, its capability predicate (published as
 * Swagger extensions) and, for an effectful operation, the required
 * Idempotency-Key bound to the shared interceptor.
 */
export function LearnerMembershipRoute(
  operation: LearnerMembershipOperationId,
) {
  const contract = LEARNER_MEMBERSHIP_OPERATION_CATALOGUE[operation];
  const declared = [
    LearnerMembershipOperation(operation),
    LearnerMembershipEffect(contract.effect),
    ApiExtension(LEARNER_MEMBERSHIP_OPERATION_EXTENSION, operation),
    ApiExtension(LEARNER_MEMBERSHIP_CAPABILITIES_EXTENSION, [
      ...contract.capabilities,
    ]),
    ApiExtension(LEARNER_MEMBERSHIP_EFFECT_EXTENSION, contract.effect),
  ];
  if (contract.effect === 'NONE') return applyDecorators(...declared);
  return applyDecorators(
    ...declared,
    UseGuards(LearnerMembershipIdempotencyKeyGuard),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description:
        'Client-generated key (8 to 128 URL-safe characters) bound to this operation, the caller and the request content. Send the same key with the same body to retry.',
    }),
    ApiConflictResponse({
      description:
        'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST (same key or intent_id, different request; nothing written), IDEMPOTENCY_OUTCOME_INDETERMINATE (an earlier attempt has no recorded outcome; read the resource before using a new key), or a domain conflict named by its code',
    }),
  );
}

/** Class-level Swagger responses shared by every feature-22 controller. */
export function ApiLearnerMembershipController() {
  return applyDecorators(
    ApiTags('Learner membership'),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({
      description:
        'PROGRESSION.CAPABILITY.NOT_GRANTED, PROGRESSION.DECIDER.CONFLICT or PROGRESSION.APPEAL.SAME_REVIEWER',
    }),
    ApiNotFoundResponse({
      description:
        'RELEASE.OPERATION.DISABLED when the release profile does not admit the operation; otherwise PROGRESSION.RESOURCE.NOT_FOUND, identical for an absent and an out-of-scope id',
    }),
  );
}

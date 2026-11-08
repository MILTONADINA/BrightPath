import { BadRequestException, applyDecorators } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import { UserRole } from '../auth/roles.decorator';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  FeePolicyResponses,
  type FeePolicySuccess,
} from './dto/fee-policy.dto';

/** Draft-edit authority (BP-FEE-POLICY-DRAFT-001). */
export const FEE_POLICY_DRAFT_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
] as const;

/**
 * Publication is a separate authority (BP-FEE-POLICY-PUBLISH-001, LB-06-F06).
 * A finance preparer holding draft-edit authority alone cannot publish.
 */
export const FEE_POLICY_PUBLISH_ROLES = [
  UserRole.ADMIN,
  UserRole.BURSAR,
] as const;

/**
 * The fee-policy handlers read only the actor and the school scope. `sub` is
 * optional in the type on purpose: a guarded request can still lack it
 * (RolesGuard accepts the `userId` alias), and requireActorId fails closed.
 */
export type FeePolicyRequest = {
  user: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
};

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

/**
 * Effectful fee-policy mutations carry a client-generated `idempotency-key`
 * (the refund pattern). The global IdempotencyInterceptor replays the first
 * response for the same key and request; requiring the key here means a retry
 * of a draft create cannot silently create a second draft.
 */
export function requireFeePolicyIdempotencyKey(
  value: string | undefined,
): string {
  if (typeof value !== 'string' || !IDEMPOTENCY_KEY.test(value)) {
    throw new BadRequestException('A valid idempotency-key header is required');
  }
  return value;
}

/** OpenAPI documentation for the required `idempotency-key` header. */
function FeePolicyIdempotencyHeader() {
  return ApiHeader({
    name: 'idempotency-key',
    required: true,
    description:
      'Client-generated key, 8-128 characters of letters, digits, "_" or "-". A retry with the same key and body replays the first response without a second write.',
  });
}

/** Mutation operations: the idempotency header plus the documented responses. */
export function FeePolicyMutationResponses(
  success: FeePolicySuccess,
  ...statuses: Array<400 | 404 | 409>
) {
  return applyDecorators(
    FeePolicyIdempotencyHeader(),
    FeePolicyResponses(success, ...statuses),
  );
}

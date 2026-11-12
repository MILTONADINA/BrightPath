import { BadRequestException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import type { LmsContentPolicyActor } from './lms-content-policy.service';

/** Same shape the shared IdempotencyInterceptor and the other policy routes accept. */
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

/**
 * POST /lms/content/policy is an effectful mutation: it MUST carry an
 * Idempotency-Key (the shared IdempotencyInterceptor dedups on it, bound to the
 * principal and the request digest) in addition to the body intent_id the
 * service binds into the signed row. A missing or malformed key is refused
 * before any domain read.
 */
export function requireLmsContentIdempotencyKey(key?: string): string {
  if (!key || !IDEMPOTENCY_KEY.test(key)) {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  return key;
}

/**
 * The signer, from the verified principal only: tenant and user from the
 * session, school scope from the role rows RolesGuard admitted for THIS route
 * (LMS_CONTENT_POLICY_SIGN_ROLES). Nothing comes from the body.
 */
export function lmsContentPolicyActor(
  req: RoleScopedRequest,
): LmsContentPolicyActor {
  return {
    tenantId: requestTenantId(req),
    userId: requestActorId(req),
    scope: requestRoleScope(req),
  };
}

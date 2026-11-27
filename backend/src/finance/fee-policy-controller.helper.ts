import {
  BadRequestException,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiUnauthorizedResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from '../finance-collection/applicability/finance-collection-applicability.guard';
import {
  FinanceCollectionCapabilityGuard,
  RequiresAnyFinanceCollectionCapability,
  RequiresFinanceCollectionCapability,
} from '../finance-collection/finance-collection-capability.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  FeePolicyResponses,
  type FeePolicySuccess,
} from './dto/fee-policy.dto';

/** Requirement row and capability of the draft routes (BP-FEE-POLICY-DRAFT-001). */
export const FEE_POLICY_DRAFT_REQUIREMENT = 'BP-FEE-POLICY-DRAFT-001';
export const FEE_POLICY_DRAFT_CAPABILITY = 'finance.fee.draft' as const;

/**
 * Publication is a separate capability (BP-FEE-POLICY-PUBLISH-001). A caller
 * holding `finance.fee.draft` alone is refused by the capability guard before
 * the service runs. No role label grants either capability, and no grant
 * source exists while OWNER-GRANT-001 is open (deny by default).
 */
export const FEE_POLICY_PUBLISH_REQUIREMENT = 'BP-FEE-POLICY-PUBLISH-001';
export const FEE_POLICY_PUBLISH_CAPABILITY = 'finance.fee.publish' as const;

/**
 * Controller-level authentication and authorization: the release-row
 * applicability guard, then the capability guard. RolesGuard is not used;
 * a role label never creates fee-policy authority.
 */
export function FeePolicyControllerSecurity() {
  return applyDecorators(
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    UseGuards(
      SupabaseGuard,
      FinanceCollectionApplicabilityGuard,
      FinanceCollectionCapabilityGuard,
    ),
  );
}

/** Release-row applicability plus the one capability a draft route needs. */
export function FeePolicyDraftAuthority() {
  return applyDecorators(
    FinanceCollectionRequirement(FEE_POLICY_DRAFT_REQUIREMENT),
    RequiresFinanceCollectionCapability(FEE_POLICY_DRAFT_CAPABILITY),
    FeePolicyRefusalResponses(),
  );
}

/**
 * Draft reads: the preparer (draft capability) or the distinct approver who
 * must read the exact draft it publishes (publish capability, O-19-1). Edits
 * stay FeePolicyDraftAuthority, so the approver can read but never draft.
 */
export function FeePolicyDraftReadAuthority() {
  return applyDecorators(
    FinanceCollectionRequirement(FEE_POLICY_DRAFT_REQUIREMENT),
    RequiresAnyFinanceCollectionCapability(
      FEE_POLICY_DRAFT_CAPABILITY,
      FEE_POLICY_PUBLISH_CAPABILITY,
    ),
    FeePolicyRefusalResponses(),
  );
}

/** Release-row applicability plus the distinct publish capability. */
export function FeePolicyPublishAuthority() {
  return applyDecorators(
    FinanceCollectionRequirement(FEE_POLICY_PUBLISH_REQUIREMENT),
    RequiresFinanceCollectionCapability(FEE_POLICY_PUBLISH_CAPABILITY),
    FeePolicyRefusalResponses(),
  );
}

/** Refusals raised by the guards before any domain read. */
function FeePolicyRefusalResponses() {
  return applyDecorators(
    ApiForbiddenResponse({
      description:
        'The finance capability for this operation is missing, or the approver drafted the policy',
    }),
    ApiServiceUnavailableResponse({
      description:
        'The requirement row is not admitted by an approved release profile',
    }),
  );
}

/**
 * The fee-policy handlers read only the actor and the school scope. `sub` is
 * optional in the type on purpose; requireActorId fails closed. The
 * capability guard sets `organizationScope` to exactly the schools where the
 * route's capability is held.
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

/**
 * The scope the capability guard derived. A missing scope never widens to the
 * tenant: it becomes the empty school set, so every scoped query matches only
 * tenant-wide definitions for reads and nothing for writes.
 */
export function feePolicyScope(req: FeePolicyRequest): ActorOrganizationScope {
  return req.organizationScope ?? { tenantWide: false, organizationIds: [] };
}

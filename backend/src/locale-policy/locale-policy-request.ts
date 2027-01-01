import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type {
  LocalePolicyRefusal,
  Verdict,
} from '../common/graph-locale-policy-policy-helper';

/** Authenticated request shape of the feature 24 routes (tenant, actor, school scope). */
export type LocalePolicyRequest = {
  user?: { sub?: string; tenant_id?: string; sessionId?: string | null };
  organizationScope?: ActorOrganizationScope;
};

/** Every refusal is a registered code (error-codes.ts); its status comes from ERROR_STATUS_MAP. */
const CODE: Record<LocalePolicyRefusal, ErrorCode> = {
  INSTITUTION_TYPE_MISMATCH: ErrorCode.LOCALE_INSTITUTION_TYPE_MISMATCH,
  VARIANT_UNAVAILABLE: ErrorCode.LOCALE_VARIANT_UNAVAILABLE,
  LEVELS_EMPTY: ErrorCode.LOCALE_LEVELS_EMPTY,
  LEVEL_CODE_DUPLICATE: ErrorCode.LOCALE_LEVEL_CODE_DUPLICATE,
  LEVEL_ORDINAL_DUPLICATE: ErrorCode.LOCALE_LEVEL_ORDINAL_DUPLICATE,
  EFFECTIVE_DATE_INVALID: ErrorCode.LOCALE_EFFECTIVE_DATE_INVALID,
  EFFECTIVE_DATE_NOT_AFTER_CURRENT:
    ErrorCode.LOCALE_EFFECTIVE_DATE_NOT_AFTER_CURRENT,
  STALE_BASE_VERSION: ErrorCode.LOCALE_STALE_BASE_VERSION,
  STRUCTURE_EXISTS: ErrorCode.LOCALE_STRUCTURE_EXISTS,
  VERSION_NOT_CURRENT: ErrorCode.LOCALE_VERSION_NOT_CURRENT,
  SUBJECT_DUPLICATE: ErrorCode.LOCALE_SUBJECT_DUPLICATE,
  SUBJECT_ARCHIVED: ErrorCode.LOCALE_SUBJECT_ARCHIVED,
  SUBJECT_CODE_TAKEN: ErrorCode.LOCALE_SUBJECT_CODE_TAKEN,
  FUTURE_EFFECTIVE_DATE: ErrorCode.LOCALE_FUTURE_EFFECTIVE_DATE_UNSUPPORTED,
  CODE_INVALID: ErrorCode.LOCALE_CODE_INVALID,
  IDEMPOTENCY_KEY_REUSED:
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
  JURISDICTION_NOT_CONFIGURED: ErrorCode.LOCALE_JURISDICTION_NOT_CONFIGURED,
  ERASURE_ITEM_NOT_RETRYABLE: ErrorCode.LOCALE_ERASURE_ITEM_NOT_RETRYABLE,
  ERASURE_EXCEPTION_GROUND_REQUIRED:
    ErrorCode.LOCALE_ERASURE_EXCEPTION_GROUND_REQUIRED,
  ERASURE_SAME_ACTOR: ErrorCode.LOCALE_ERASURE_SAME_ACTOR,
  ERASURE_PLAN_NOT_APPROVED: ErrorCode.LOCALE_ERASURE_PLAN_NOT_APPROVED,
  CASE_NOT_READY: ErrorCode.LOCALE_CASE_NOT_READY,
  SAFEGUARDING_CROSS_DOMAIN: ErrorCode.LOCALE_SAFEGUARDING_CROSS_DOMAIN,
  INTENT_IN_FLIGHT: ErrorCode.LOCALE_INTENT_IN_FLIGHT,
};

const MESSAGE: Partial<Record<LocalePolicyRefusal, string>> = {
  VARIANT_UNAVAILABLE:
    'This variant is unavailable pending its own schema and acceptance.',
  INSTITUTION_TYPE_MISMATCH:
    'This variant does not apply to this institution type.',
  SUBJECT_DUPLICATE:
    'A subject with this code or name already exists in this school.',
  STALE_BASE_VERSION: 'This changed since you opened it. Reload and try again.',
  IDEMPOTENCY_KEY_REUSED:
    'This request key was already used for a different change. Start a new change.',
  INTENT_IN_FLIGHT:
    'This change is already being saved. Reload to see the result.',
  FUTURE_EFFECTIVE_DATE:
    'A change that starts after today cannot be published yet. Publish it on the day it takes effect.',
};

/**
 * A refusal is raised inside the transaction that owns the effect, before
 * commit, so nothing is written: a proven no-effect outcome (FR-002, FR-003).
 * The body carries the code and a plain message, never an identifier.
 */
export class LocalePolicyRefusalException extends DomainException {
  readonly provenNoEffect = true as const;

  constructor(
    public readonly refusal: LocalePolicyRefusal,
    /** For a refusal that names what the caller typed. */
    message?: string,
  ) {
    super(
      CODE[refusal],
      message ?? MESSAGE[refusal] ?? 'The request was refused.',
    );
  }
}

export function throwIfRefused<T>(verdict: Verdict<T>): T {
  if (!verdict.ok) throw new LocalePolicyRefusalException(verdict.refusal);
  return verdict.value;
}

/** One body for unknown, foreign-tenant, sibling-school and out-of-scope records. */
export function localePolicyNotFound(): NotFoundException {
  return new NotFoundException({
    code: ErrorCode.LOCALE_NOT_FOUND,
    message: 'Record not found',
  });
}

/** FR-001: the target school must be in the capability scope; else uniform not-found. */
export function assertSchoolInScope(
  scope: ActorOrganizationScope | undefined,
  organizationId: string,
): void {
  if (
    !scope ||
    scope.tenantWide ||
    !scopeCoversOrganization(scope, organizationId)
  ) {
    throw localePolicyNotFound();
  }
}

const INTENT = /^[A-Za-z0-9_-]{8,128}$/;

/** Effectful mutations carry an intent id (Idempotency-Key header or body intent_id). */
export function requireIntentId(
  headerKey: string | undefined,
  bodyIntent: string,
): string {
  if (!INTENT.test(bodyIntent))
    throw new BadRequestException('intent_id is invalid');
  if (headerKey !== undefined && headerKey !== bodyIntent) {
    throw new BadRequestException('Idempotency-Key must equal intent_id');
  }
  return bodyIntent;
}

/** The verified principal: tenant and actor from the session, scope from the capability guard. */
export function localePolicyActor(req: LocalePolicyRequest): {
  tenantId: string;
  actorId: string;
  scope: ActorOrganizationScope | undefined;
} {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
    scope: req.organizationScope,
  };
}

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { releaseTermAdmits } from '../release-authority/runtime-operation-admission.helper';
import {
  localePolicyOperation,
  requirementActivatable,
  UNMOUNTED_LOCALE_OPERATIONS,
  type LocalePolicyOperationId,
} from './locale-policy-operations.catalogue';

export const LOCALE_POLICY_OPERATION_KEY = 'localePolicyOperation';

/** Declares the catalogue operation a handler implements (FR-005, FR-008). */
export const LocalePolicyOperation = (id: LocalePolicyOperationId) =>
  SetMetadata(LOCALE_POLICY_OPERATION_KEY, id);

/** Registered disabled-operation body (O-53-4, DC-5). Byte-identical for every operation. */
export const RELEASE_OPERATION_DISABLED_BODY = {
  code: ErrorCode.RELEASE_OPERATION_DISABLED,
  message: 'This operation is not available.',
  details: { retryable: false },
} as const;

/**
 * ADM-1, PROVISIONAL (CTO ruling 2026-12-23 on the pattern of the supervisor's
 * question 14 ruling; owner confirms before main; ledger BM-057): the term used
 * outside a release-restricted runtime. Only the literal `false`
 * opens, so an unanswered restriction check leaves the static flag deciding.
 */
function unrestrictedTerm(id: LocalePolicyOperationId): boolean {
  if (UNMOUNTED_LOCALE_OPERATIONS.has(id)) return false;
  return (
    isReleaseRestrictedRuntime(process.env) === false ||
    localePolicyOperation(id).admitted
  );
}

/**
 * FR-005: an operation the active release profile does not admit has no
 * reachable success path. Runs before the capability guard, pipes and any
 * domain read, in every runtime. A handler that declares no operation is
 * refused the same way (fail closed). The denial log carries the operation id
 * only, never a tenant, actor, path parameter or body.
 *
 * INV-AUTHZ-190: the admission term is releaseTermAdmits (in a
 * release-restricted runtime the ADR-007 decision for this route; elsewhere
 * unrestrictedTerm, ADM-1). The FR-008 register term (no
 * PENDING cell) stays deny-only in every runtime.
 */
@Injectable()
export class LocalePolicyAdmissionGuard implements CanActivate {
  private readonly logger = new Logger('LocalePolicyAdmission');

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const id = this.reflector.getAllAndOverride<
      LocalePolicyOperationId | undefined
    >(LOCALE_POLICY_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    if (
      id &&
      releaseTermAdmits(context, () => unrestrictedTerm(id)) &&
      requirementActivatable(localePolicyOperation(id).requirement)
    )
      return true;
    this.logger.warn(`operation_disabled op=${id ?? 'undeclared'}`);
    throw new NotFoundException({
      ...RELEASE_OPERATION_DISABLED_BODY,
      details: { ...RELEASE_OPERATION_DISABLED_BODY.details },
    });
  }
}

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
import { releaseTermAdmits } from '../release-authority/runtime-operation-admission.helper';
import {
  localeCodeLockAdmits,
  localePolicyOperation,
  requirementActivatable,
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
 * FR-005: an operation the active release profile does not admit has no
 * reachable success path. Runs before the capability guard, pipes and any
 * domain read, in every runtime. A handler that declares no operation is
 * refused the same way (fail closed). The denial log carries the operation id
 * only, never a tenant, actor, path parameter or body.
 *
 * INV-AUTHZ-190: the admission term is releaseTermAdmits (in a
 * release-restricted runtime the ADR-007 decision for this route). Two
 * deny-only terms stay in every runtime: the FR-008 register term (no PENDING
 * cell) and the catalogue's static `admitted` code lock (list B /
 * LB-08-RIGHTS-MANUAL), pending the CTO decision on retiring it.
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
      releaseTermAdmits(context, () => true) &&
      requirementActivatable(localePolicyOperation(id).requirement) &&
      localeCodeLockAdmits(id)
    )
      return true;
    this.logger.warn(`operation_disabled op=${id ?? 'undeclared'}`);
    throw new NotFoundException({
      ...RELEASE_OPERATION_DISABLED_BODY,
      details: { ...RELEASE_OPERATION_DISABLED_BODY.details },
    });
  }
}

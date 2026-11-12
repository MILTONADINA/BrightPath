import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Per-operation admission for provider-custody routes (FR-006, FR-015).
 *
 * The blanket ReleaseAdmissionGuard only contains DEPLOYED runtimes. This
 * guard makes each unapproved provider operation unreachable in EVERY
 * runtime, development and test included, despite an installed SDK, mock,
 * adapter or route. Flags are compile-time constants with no environment
 * switch: enabling one is a reviewed code change that must cite an approved
 * profile row (ADR-007) and INV-SEC-023 evidence.
 */
export const PROVIDER_CUSTODY_OPERATIONS = [
  'integrations.delegated_oauth',
  'integrations.provider_decisions.read',
  'integrations.classroom_sync',
  'files.quarantine_lifecycle',
] as const;
export type ProviderCustodyOperation =
  (typeof PROVIDER_CUSTODY_OPERATIONS)[number];

/** Every flag is OFF in all profiles (spec Rollout, FIRST_SCHOOL_PORTAL_V1). */
export const PROVIDER_CUSTODY_FLAGS: Readonly<
  Record<ProviderCustodyOperation, boolean>
> = Object.freeze({
  'integrations.delegated_oauth': false,
  'integrations.provider_decisions.read': false,
  'integrations.classroom_sync': false,
  'files.quarantine_lifecycle': false,
});

export const PROVIDER_CUSTODY_OPERATION_KEY = 'provider_custody_operation';

/** Tag a handler or controller with the provider-custody operation it serves. */
export const ProviderCustodyOperationTag = (op: ProviderCustodyOperation) =>
  SetMetadata(PROVIDER_CUSTODY_OPERATION_KEY, op);

export function providerCustodyOperationAdmitted(
  op: string | undefined,
  flags: Readonly<Record<string, boolean>> = PROVIDER_CUSTODY_FLAGS,
): boolean {
  // An untagged route behind this guard is a wiring error: deny.
  return !!op && flags[op] === true;
}

@Injectable()
export class ProviderCustodyAdmissionGuard implements CanActivate {
  private readonly logger = new Logger(ProviderCustodyAdmissionGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const op = this.reflector.getAllAndOverride<string>(
      PROVIDER_CUSTODY_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (providerCustodyOperationAdmitted(op)) return true;
    this.logger.warn(
      `provider_operation_denied reason=operation_disabled op=${op ?? 'untagged'}`,
    );
    // O-53-4: the registered disabled-operation response, before any read.
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available.',
    );
  }
}

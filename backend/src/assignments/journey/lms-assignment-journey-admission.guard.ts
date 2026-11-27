import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  type LmsJourneyOperation,
  isJourneyOperationEnabled,
} from './lms-assignment-journey.operations';

export const LMS_JOURNEY_OPERATION_KEY = 'lms-assignment-journey:operation';

/** Names the catalogued journey operation a route serves (FR-015). */
export const LmsJourneyOperationRoute = (operation: LmsJourneyOperation) =>
  SetMetadata(LMS_JOURNEY_OPERATION_KEY, operation);

/**
 * Supplies the active release profile. No signed profile exists yet (ADR-007 Proposed), so
 * the module binds a resolver that answers undefined; there is deliberately no environment
 * switch that can enable the journey.
 */
export const LMS_JOURNEY_PROFILE_RESOLVER = Symbol(
  'LMS_JOURNEY_PROFILE_RESOLVER',
);
export type LmsJourneyProfileResolver = () => string | undefined;

/**
 * O-53-4 / DC-5: an operation the active profile does not admit answers the registered
 * `404 RELEASE.OPERATION.DISABLED` before any domain read. A route without a declared
 * operation is treated as unadmitted (fail closed).
 */
@Injectable()
export class LmsJourneyAdmissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(LMS_JOURNEY_PROFILE_RESOLVER)
    private readonly resolveProfile?: LmsJourneyProfileResolver,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const operation = this.reflector.getAllAndOverride<
      LmsJourneyOperation | undefined
    >(LMS_JOURNEY_OPERATION_KEY, [context.getHandler(), context.getClass()]);
    const profile = this.resolveProfile ? this.resolveProfile() : undefined;
    if (!operation || !isJourneyOperationEnabled(profile, operation)) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not enabled in the active release.',
      );
    }
    return true;
  }
}

/**
 * FR-007 (BP-BLUEPRINT-0399-AC-001): the legacy multipart upload straight into assignment
 * storage is denied. Bytes move only through a NestJS-issued one-purpose capability.
 */
@Injectable()
export class LmsAssignmentLegacyPathDeniedGuard implements CanActivate {
  canActivate(): boolean {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_LEGACY_PATH_DENIED,
      'Direct multipart upload is retired; use the reserve, transfer and confirm flow.',
    );
  }
}

/** FR-007: a submission references opaque file ids only; free-form file URLs are denied. */
export function assertNoLegacyFileUrls(
  fileUrls: readonly unknown[] | undefined | null,
): void {
  if (fileUrls && fileUrls.length > 0) {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_LEGACY_PATH_DENIED,
      'file_urls is retired; attach opaque file ids through the attempt endpoint.',
    );
  }
}

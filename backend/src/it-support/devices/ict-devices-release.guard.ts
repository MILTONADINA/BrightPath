import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ICT_REQUIREMENT_ROW,
  ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1,
} from '../../common/capabilities/ict-support.capabilities';

/**
 * FR-005 (BP-RELEASE-AC-001) / O-53-4: BP-ICT-DEVICE-INVENTORY-001 is not in
 * FIRST_SCHOOL_PORTAL_V1, so every device route answers the registered
 * byte-identical `404 RELEASE.OPERATION.DISABLED` before authentication, pipes
 * or any domain read, in every runtime.
 *
 * The metadata key is the same string the shared
 * `common/decorators/release-operation-disabled.decorator.ts` uses in sibling
 * feature work, so the integrator can replace this local marker with the shared
 * decorator once ReleaseAdmissionGuard honours it globally.
 */
export const ICT_RELEASE_OPERATION_DISABLED_KEY = 'releaseOperationDisabled';

/** Marks a handler or controller with the requirement row it belongs to. */
export const IctReleaseOperation = (requirementRow: string) =>
  SetMetadata(ICT_RELEASE_OPERATION_DISABLED_KEY, requirementRow);

export const RELEASE_OPERATION_DISABLED_BODY = Object.freeze({
  statusCode: 404,
  code: 'RELEASE.OPERATION.DISABLED',
  message: 'This operation is not available in this release.',
  retryable: false,
});

/** A row is admitted only when the profile constant lists it; nothing else enables it. */
export function isIctRowAdmitted(requirementRow: string): boolean {
  return ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1.includes(requirementRow);
}

@Injectable()
export class IctDevicesReleaseGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const row =
      this.reflector.getAllAndOverride<string | undefined>(
        ICT_RELEASE_OPERATION_DISABLED_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? ICT_REQUIREMENT_ROW.DEVICE;
    if (isIctRowAdmitted(row)) return true;
    throw new HttpException({ ...RELEASE_OPERATION_DISABLED_BODY }, 404);
  }
}

import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ICT_REQUIREMENT_ROW,
  ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1,
} from '../../common/capabilities/ict-support.capabilities';

/**
 * Feature 20 release-authority marker for the service-inventory and
 * integration-administration routes (FR-005, BP-RELEASE-AC-001, ADR-007,
 * O-53-4).
 *
 * FIRST_SCHOOL_PORTAL_V1 admits no ICT row and O-20-1 decides that no product
 * route configures a provider, so every marked route answers the registered
 * byte-identical `404 RELEASE.OPERATION.DISABLED` before authentication, pipes
 * or any domain read, in every runtime. A handler without a known marker is
 * refused the same way (deny-by-default). The metadata key is the shared
 * `releaseOperationDisabled` string used by sibling feature work so the
 * integrator can swap in the shared decorator later.
 */
export const ICT_RELEASE_OPERATION_KEY = 'releaseOperationDisabled';

export type IctAdminRequirementRow =
  typeof ICT_REQUIREMENT_ROW.SERVICE | typeof ICT_REQUIREMENT_ROW.INTEGRATION;

const MARKABLE: readonly string[] = [
  ICT_REQUIREMENT_ROW.SERVICE,
  ICT_REQUIREMENT_ROW.INTEGRATION,
];

export const IctReleaseOperation = (requirementRow: IctAdminRequirementRow) =>
  SetMetadata(ICT_RELEASE_OPERATION_KEY, requirementRow);

export const ICT_RELEASE_DISABLED_BODY = Object.freeze({
  statusCode: 404,
  code: 'RELEASE.OPERATION.DISABLED',
  message: 'This operation is not available in this release.',
  retryable: false,
});

export function ictOperationDisabled(): HttpException {
  return new HttpException({ ...ICT_RELEASE_DISABLED_BODY }, 404);
}

/** Admitted only when the profile constant lists the row; nothing else enables it. */
export function isIctAdminRowAdmitted(
  requirementRow: string | undefined,
): boolean {
  return (
    requirementRow !== undefined &&
    MARKABLE.includes(requirementRow) &&
    ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1.includes(requirementRow)
  );
}

@Injectable()
export class IctReleaseAuthorityGuard implements CanActivate {
  private readonly logger = new Logger(IctReleaseAuthorityGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const row = this.reflector.get<string | undefined>(
      ICT_RELEASE_OPERATION_KEY,
      context.getHandler(),
    );
    if (isIctAdminRowAdmitted(row)) return true;
    const reason = row && MARKABLE.includes(row) ? 'NOT_ADMITTED' : 'UNMARKED';
    this.logger.warn(`ict_operation_gate_denied_total{reason=${reason}}`);
    throw ictOperationDisabled();
  }
}

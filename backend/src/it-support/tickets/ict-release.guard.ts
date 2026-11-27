/**
 * FR-005 (BP-RELEASE-AC-001): every /it-support route carries the requirement
 * row it belongs to, and this guard refuses it unless the active release
 * profile admits that row.
 *
 * FIRST_SCHOOL_PORTAL_V1 admits no ICT row (Release Status), so in every
 * release-restricted runtime (deployed, Vercel, production) each ICT route is
 * denied before any domain read, with the platform's single disabled-operation
 * response. Development and test runtimes are left to the global
 * ReleaseAdmissionGuard's containment rule so the D3 primitives can be
 * verified; there is no environment switch, role label or client flag that
 * enables an ICT route in a restricted runtime.
 *
 * A route with no row marker is refused in EVERY runtime (fail closed), so a
 * newly added handler cannot become reachable by forgetting the marker.
 * This guard is never combined with @ReleaseAuthorityProbe.
 */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import { ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1 } from '../../common/capabilities/ict-support.capabilities';
import { logIctDenial } from './ict-ticket-access.helper';

export const ICT_RELEASE_ROW_KEY = 'ictReleaseRequirementRow';

/** Marks a handler (or controller) with its release-profile requirement row. */
export const IctReleaseRow = (requirementRow: string) =>
  SetMetadata(ICT_RELEASE_ROW_KEY, requirementRow);

/** Pure decision, exported for the FR-005 behaviour test. */
export function isIctRowReachable(
  requirementRow: string | undefined,
  environment: Readonly<Record<string, string | undefined>>,
  admittedRows: readonly string[] = ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1,
): boolean {
  if (!requirementRow) return false;
  if (!isReleaseRestrictedRuntime(environment)) return true;
  return admittedRows.includes(requirementRow);
}

@Injectable()
export class IctReleaseGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const row = this.reflector.getAllAndOverride<string | undefined>(
      ICT_RELEASE_ROW_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isIctRowReachable(row, process.env)) return true;
    logIctDenial('ict.release', row ? 'row_not_admitted' : 'row_unmarked');
    // Same body as ReleaseAdmissionGuard (today's single registered
    // disabled-operation response; O-53-4 target code is owned by feature 53).
    throw new ServiceUnavailableException({
      statusCode: 503,
      error: 'Service Unavailable',
      code: 'RELEASE_AUTHORITY_UNAVAILABLE',
      message:
        'This BrightPath release is not authorized to serve product traffic.',
    });
  }
}

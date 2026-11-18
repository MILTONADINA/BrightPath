import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ReleaseOperationAdmissionService } from '../../cohort-profiles/release-operation-admission.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import {
  RELEASE_OPERATION_KEY,
  isWellFormedReleaseOperationId,
  type ReleaseOperationAdmitter,
} from '../decorators/release-operation.decorator';
import {
  isReleaseRestrictedRuntime,
  releaseAuthorityUnavailable,
} from './release-admission.guard';
import { resolveAuthenticatedTenantId } from './subscription-tenant-resolver';

/** Why a request was refused; logged without any identifier (INV-SEC-005). */
export type ReleaseOperationDenialReason =
  | 'NON_HTTP_CONTEXT'
  | 'OPERATION_UNMARKED'
  | 'TENANT_UNVERIFIED'
  | 'AUTHORITY_UNAVAILABLE'
  | 'OPERATION_NOT_ADMITTED'
  | 'ADMISSION_ERROR';

/**
 * Per-operation release admission (feature 08 FR-006, BP-RELEASE-AC-001,
 * INV-AUTHZ-028).
 *
 * Outside a release-restricted runtime nothing changes. Inside one, a request
 * passes only when:
 * - the route is one of the marked tenant-data-free probes, or
 * - the route carries a well-formed `@ReleaseOperation(id)`, the bearer is
 *   verified, the tenant is read from the verified principal's profile (never
 *   from a header, query or body), and ReleaseOperationAdmissionService admits
 *   that id for that tenant's cohort in the deployed environment (ACTIVE
 *   verified manifest + catalogue + profile row all agree).
 *
 * Every other outcome (no id, empty catalogue, missing/revoked/expired
 * manifest, schema pending, unverifiable bearer, any thrown error) answers the
 * single registered disabled-operation response, today
 * `503 RELEASE_AUTHORITY_UNAVAILABLE`, before any domain read. Nothing here
 * defaults to admitted, and there is no environment switch that admits.
 */
@Injectable()
export class ReleaseOperationAdmissionGuard
  implements CanActivate, ReleaseOperationAdmitter
{
  private readonly logger = new Logger(ReleaseOperationAdmissionGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly admission: ReleaseOperationAdmissionService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!isReleaseRestrictedRuntime(process.env)) return true;
    const isProbe = this.reflector.getAllAndOverride<boolean>(
      RELEASE_AUTHORITY_PROBE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isProbe === true) return true;
    return this.admitRestricted(context);
  }

  /** Restricted-runtime decision for a non-probe route; admit or throw. */
  async admitRestricted(context: ExecutionContext): Promise<boolean> {
    const reason = await this.denialReason(context);
    if (reason === null) return true;
    this.logger.warn(`Release admission refused (${reason}).`);
    throw releaseAuthorityUnavailable();
  }

  private async denialReason(
    context: ExecutionContext,
  ): Promise<ReleaseOperationDenialReason | null> {
    try {
      if (context.getType() !== 'http') return 'NON_HTTP_CONTEXT';
      const operationId = this.reflector.getAllAndOverride<unknown>(
        RELEASE_OPERATION_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (!isWellFormedReleaseOperationId(operationId)) {
        return 'OPERATION_UNMARKED';
      }
      const request = context.switchToHttp().getRequest<{
        headers?: unknown;
      }>();
      const tenantId = await resolveAuthenticatedTenantId(
        this.prisma,
        request,
      );
      if (typeof tenantId !== 'string' || tenantId.length === 0) {
        return 'TENANT_UNVERIFIED';
      }
      const decision = await this.admission.decideForTenant(
        tenantId,
        operationId,
      );
      if (decision.admitted === true) return null;
      return decision.code === 'RELEASE.AUTHORITY.UNAVAILABLE'
        ? 'AUTHORITY_UNAVAILABLE'
        : 'OPERATION_NOT_ADMITTED';
    } catch {
      // A thrown verifier, store or decision error never admits; its text is
      // not logged because it can carry identifiers.
      return 'ADMISSION_ERROR';
    }
  }
}

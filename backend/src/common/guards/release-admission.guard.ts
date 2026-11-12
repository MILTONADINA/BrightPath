import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import {
  RELEASE_OPERATION_ADMITTER,
  type ReleaseOperationAdmitter,
} from '../decorators/release-operation.decorator';
import { isExplicitDevelopmentOrTest } from '../runtime-environment';

/**
 * Temporary fail-closed production boundary for ADR-007 / INV-AUTHZ-028.
 *
 * BrightPath has no approved production release profile and the signed,
 * operation-level runtime envelope is still OPEN. Deployed/Vercel and explicit
 * production runtimes must therefore refuse every product operation. Only the
 * two explicitly marked, tenant-data-free liveness/readiness probes remain
 * reachable. Development and test traffic is unaffected so the future
 * envelope can be implemented and verified without an unsafe environment
 * bypass being available in a deployment.
 *
 * This guard is containment, not the future release-authority implementation.
 * It intentionally has no environment switch that can enable business routes.
 * Feature 08 FR-006: when the per-operation admitter is provided (feature 08
 * CohortProfilesModule), a non-probe route is delegated to it and passes only
 * on an explicit catalogue + signed manifest + profile admit; without it the
 * blanket refusal below stands.
 */
@Injectable()
export class ReleaseAdmissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(RELEASE_OPERATION_ADMITTER)
    private readonly operationAdmitter?: ReleaseOperationAdmitter,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    if (!isReleaseRestrictedRuntime(process.env)) return true;

    const isProbe = this.reflector.getAllAndOverride<boolean>(
      RELEASE_AUTHORITY_PROBE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isProbe === true) return true;

    if (this.operationAdmitter) {
      return this.operationAdmitter.admitRestricted(context);
    }
    throw releaseAuthorityUnavailable();
  }
}

/** The single registered disabled-operation response (O-53-4 current state). */
export function releaseAuthorityUnavailable(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    statusCode: 503,
    error: 'Service Unavailable',
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    message:
      'This BrightPath release is not authorized to serve product traffic.',
  });
}

/** Exported for exhaustive environment-boundary tests. */
export function isReleaseRestrictedRuntime(
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return (
    !isExplicitDevelopmentOrTest(environment.NODE_ENV) ||
    environment.VERCEL === '1' ||
    environment.VERCEL_ENV !== undefined
  );
}

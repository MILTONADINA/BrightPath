import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_OPERATION_DISABLED_KEY } from '../decorators/release-operation-disabled.decorator';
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
 */
@Injectable()
export class ReleaseAdmissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // FR-009: an operation the profile does not admit has no success path in
    // any runtime. Checked first, so it never reaches a domain read.
    const disabledOperation = this.reflector.getAllAndOverride<
      string | undefined
    >(RELEASE_OPERATION_DISABLED_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (disabledOperation !== undefined) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        code: 'RELEASE.OPERATION.DISABLED',
        message: 'This operation is not available in this release.',
      });
    }

    if (!isReleaseRestrictedRuntime(process.env)) return true;

    const isProbe = this.reflector.getAllAndOverride<boolean>(
      RELEASE_AUTHORITY_PROBE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isProbe === true) return true;

    throw releaseAuthorityUnavailable();
  }
}

/** The single registered response for an unadmitted operation (today's form). */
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

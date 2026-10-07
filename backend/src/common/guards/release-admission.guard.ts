import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import {
  type ReleaseDecision,
  ReleaseEnvelopeService,
} from '../../release-authority/release-envelope.service';

/**
 * Fail-closed production boundary for ADR-007 / INV-AUTHZ-028, now delegating
 * to the stage-one release envelope (INV-AUTHZ-031 / INV-AUTHZ-032).
 *
 * BrightPath has no approved production release profile, ADR-007 is still
 * Proposed and the envelope's activation lock is a closed source constant.
 * Deployed/Vercel and explicit production runtimes therefore refuse every
 * product operation exactly as before, synchronously: only the two explicitly
 * marked, tenant-data-free liveness/readiness probes remain reachable, and an
 * uncatalogued handler is refused even before the lock is consulted.
 * Development and test traffic is unaffected so the envelope can be built and
 * verified without an unsafe environment bypass existing in a deployment.
 *
 * The envelope receives only the invoked controller class and handler name:
 * no header, query parameter, token claim or payload can select a profile.
 * This guard intentionally has no environment switch that can enable business
 * routes.
 */
@Injectable()
export class ReleaseAdmissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly envelope: ReleaseEnvelopeService,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    if (!isReleaseRestrictedRuntime(process.env)) return true;

    const isProbe = this.reflector.getAllAndOverride<boolean>(
      RELEASE_AUTHORITY_PROBE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isProbe === true) return true;

    const className = context.getClass().name;
    const handlerName = context.getHandler().name;
    if (this.envelope.precheck(className, handlerName))
      throw releaseAuthorityUnavailable();

    return this.envelope
      .admitAtIngress(className, handlerName)
      .then((decision: ReleaseDecision) => {
        if (!decision.admitted) throw releaseAuthorityUnavailable();
        const request = context
          .switchToHttp()
          .getRequest<{ releaseAdmission?: ReleaseDecision }>();
        // Recorded for the post-authentication fence recheck (stage two).
        request.releaseAdmission = decision;
        return true;
      });
  }
}

/** The single release refusal (registered as RELEASE_AUTHORITY_UNAVAILABLE). */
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
    environment.NODE_ENV === 'production' ||
    environment.VERCEL === '1' ||
    environment.VERCEL_ENV !== undefined
  );
}

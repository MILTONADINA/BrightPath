import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { alumniSecondFactorProven } from './alumni-second-factor.helper';
import { Reflector } from '@nestjs/core';
import { type RoleScopedRequest } from '../auth/roles.guard';
import { type AlumniEventCapability } from '../common/capabilities/alumni-events.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';

/** BP-ERROR-CONTRACT-001: the registered refusal code (403, fail-safe row). */
export const ALUMNI_EVENT_CAPABILITY_REQUIRED =
  ErrorCode.ALUMNI_EVENT_CAPABILITY_REQUIRED;
const ALUMNI_EVENT_CAPABILITY_KEY = 'alumni-event:capabilities';
const ALUMNI_EVENT_DENY_AS_NOT_FOUND_KEY = 'alumni-event:deny-as-404';

/** Route needs ANY ONE of these capabilities, held at the leaf school. */
export const RequiresAlumniEventCapability = (
  ...capabilities: AlumniEventCapability[]
) => SetMetadata(ALUMNI_EVENT_CAPABILITY_KEY, capabilities);

/**
 * A restricted-partition read answers 404, never 403, when the capability is
 * absent (spec: `GET /alumni/reservations/{id}/accommodation-basis`).
 */
export const AlumniEventDenyAsNotFound = () =>
  SetMetadata(ALUMNI_EVENT_DENY_AS_NOT_FOUND_KEY, true);

/** Injection token for the alumni event grant source (OWNER-GRANT-001). */
export const ALUMNI_EVENT_GRANT_SOURCE = Symbol('ALUMNI_EVENT_GRANT_SOURCE');

/**
 * Where grants live. The answer is always the leaf schools where the principal
 * holds the capability now; an empty list means no authority. A stale grant
 * therefore denies at the next request boundary (publication included).
 */
export interface AlumniEventGrantSource {
  schoolsHolding(input: {
    tenantId: string;
    principalId: string;
    capability: AlumniEventCapability;
    /** This request's proof; only the second-factor doors use it. */
    secondFactorVerified?: boolean;
  }): Promise<string[]>;
}

/** Grants nothing. The module binds StoredAlumniEventGrantSource. */
@Injectable()
export class DenyAllAlumniEventGrantSource implements AlumniEventGrantSource {
  schoolsHolding(): Promise<string[]> {
    return Promise.resolve([]);
  }
}

/**
 * Capability guard for the alumni event model routes. A route without a
 * declared capability, a caller without a grant and a role label alone are all
 * refused. The schools where a declared capability is held become the
 * request's leaf-school scope; a group-root caller gets no tenant-wide scope.
 */
@Injectable()
export class AlumniEventCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(AlumniEventCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Inject(ALUMNI_EVENT_GRANT_SOURCE)
    private readonly grants: AlumniEventGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const required = this.reflector.getAllAndOverride<AlumniEventCapability[]>(
      ALUMNI_EVENT_CAPABILITY_KEY,
      targets,
    );
    const denyAsNotFound =
      this.reflector.getAllAndOverride<boolean>(
        ALUMNI_EVENT_DENY_AS_NOT_FOUND_KEY,
        targets,
      ) === true;
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const tenantId = request.user?.tenant_id;
    const principalId = request.user?.sub ?? request.user?.userId;
    const deny = (reason: string): never => {
      // Opaque log line: no tenant, principal or resource identifiers.
      this.logger.warn(`alumni event access denied: ${reason}`);
      if (denyAsNotFound) {
        // Counter signal for a denied restricted-partition read (FR-011).
        this.logger.warn('signal=accommodation_disclosure_denied');
        throw new NotFoundException({ code: 'ALUMNI.EVENT.NOT_FOUND' });
      }
      throw new ForbiddenException({
        code: ALUMNI_EVENT_CAPABILITY_REQUIRED,
        message: 'This alumni event operation is not granted',
      });
    };
    if (!required?.length || !tenantId || !principalId) {
      return deny('no capability policy or identity');
    }
    // `sub` is the impersonated person; their grants are never lent.
    if (isImpersonatedRequest(request)) return deny('impersonation');
    const schools = new Set<string>();
    for (const capability of required) {
      const held = await this.grants.schoolsHolding({
        tenantId,
        principalId,
        capability,
        ...(alumniSecondFactorProven(request, principalId) && {
          secondFactorVerified: true,
        }),
      });
      held.forEach((school) => schools.add(school));
    }
    if (schools.size === 0) return deny('capability not granted');
    request.organizationScope = {
      tenantWide: false,
      organizationIds: [...schools],
    };
    return true;
  }
}

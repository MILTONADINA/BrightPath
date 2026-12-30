import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { LmsAnalyticsRecognitionCapability } from '../common/capabilities/lms-analytics-recognition.capabilities';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestGrantPrincipalId } from '../common/request-identity';

export const ANALYTICS_CAPABILITY_KEY = 'analytics_capabilities';

/** Any-of: the route admits a caller holding at least one listed capability. */
export const RequiresCapability = (
  ...capabilities: LmsAnalyticsRecognitionCapability[]
) => SetMetadata(ANALYTICS_CAPABILITY_KEY, capabilities);

/**
 * Where capability grants come from. The default source grants nothing
 * (OWNER-GRANT-001 is undecided), so a capability-gated route refuses until a
 * real grant source is bound to this token.
 */
export abstract class AnalyticsCapabilityGrantSource {
  /** Schools in which the user holds the capability; null when not granted. */
  abstract grantedScope(
    tenantId: string,
    userId: string,
    capability: LmsAnalyticsRecognitionCapability,
  ): Promise<ActorOrganizationScope | null>;
}

@Injectable()
export class DenyAllAnalyticsCapabilityGrantSource extends AnalyticsCapabilityGrantSource {
  grantedScope(): Promise<ActorOrganizationScope | null> {
    return Promise.resolve(null);
  }
}

export interface CapabilityScopedRequest extends AuthenticatedRequest {
  /** Per capability, the schools in which that capability is granted. */
  capabilityGrants?: Partial<
    Record<LmsAnalyticsRecognitionCapability, ActorOrganizationScope>
  >;
}

/**
 * Admits a request only on a capability grant, deny-by-default. Tenant comes
 * from the verified JWT alone. A route without @RequiresCapability is refused.
 */
@Injectable()
export class AnalyticsCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(AnalyticsCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly grants: AnalyticsCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<
      LmsAnalyticsRecognitionCapability[] | undefined
    >(ANALYTICS_CAPABILITY_KEY, [context.getHandler(), context.getClass()]);
    if (!required || required.length === 0) {
      this.logger.warn('Capability denied: route declares no capability');
      throw new ForbiddenException({ code: 'CAPABILITY.NOT_DECLARED' });
    }
    const request = context
      .switchToHttp()
      .getRequest<CapabilityScopedRequest>();
    const tenantId = request.user?.tenant_id;
    if (!tenantId || !request.user?.sub) {
      throw new ForbiddenException({ code: 'CAPABILITY.CONTEXT_REQUIRED' });
    }
    // Grants are read for the real actor; impersonation is refused.
    const userId = requestGrantPrincipalId(request);
    const grants: NonNullable<CapabilityScopedRequest['capabilityGrants']> = {};
    for (const capability of required) {
      const scope = await this.grants.grantedScope(
        tenantId,
        userId,
        capability,
      );
      if (scope && (scope.tenantWide || scope.organizationIds.length > 0)) {
        grants[capability] = scope;
      }
    }
    if (Object.keys(grants).length === 0) {
      this.logger.warn(`Capability denied: ${required.join(' | ')}`);
      throw new ForbiddenException({ code: 'CAPABILITY.NOT_GRANTED' });
    }
    request.capabilityGrants = grants;
    return true;
  }
}

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import {
  holdsApiProviderObservabilityCapability,
  type ApiProviderObservabilityCapability,
} from '../common/capabilities/api-provider-observability.capabilities';
import { ProductionSignalService } from './production-signal.service';

export const API_PROVIDER_OBSERVABILITY_CAPABILITY_KEY =
  'apiProviderObservabilityCapability';

export const RequireApiProviderObservabilityCapability = (
  capability: ApiProviderObservabilityCapability,
) => SetMetadata(API_PROVIDER_OBSERVABILITY_CAPABILITY_KEY, capability);

/**
 * Feature 55 capability guard (runs after SupabaseGuard).
 *
 * Deny-by-default: a route without a declared capability, a caller without a
 * tenant/actor, or a role set holding no explicit grant is refused with the
 * same 403. Grants are empty until OWNER-GRANT-001, so every guarded route
 * is currently denied. The denial is counted without identifiers.
 */
@Injectable()
export class ApiProviderObservabilityCapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly signals: ProductionSignalService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<
      ApiProviderObservabilityCapability | undefined
    >(API_PROVIDER_OBSERVABILITY_CAPABILITY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context
      .switchToHttp()
      .getRequest<{ user?: { sub?: string; tenant_id?: string } }>();
    const tenantId = req.user?.tenant_id;
    const actorId = req.user?.sub;
    if (capability && tenantId && actorId) {
      const rows = await resolveActorRoleRows(this.prisma, tenantId, actorId);
      const roles = rows.map((r) => r.role);
      if (holdsApiProviderObservabilityCapability(roles, capability))
        return true;
    }
    this.signals.record('auth_denial_total', {
      surface: capability?.startsWith('ops.') ? 'control_plane' : 'reconcile',
    });
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'This operation is not permitted',
    );
  }
}

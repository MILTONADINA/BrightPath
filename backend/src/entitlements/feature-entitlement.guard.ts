import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { EntitlementsService } from './entitlements.service';
import { isReadOnlyExport } from '../school-standing/school-standing.decorator';

export const REQUIRED_ENTITLEMENT_KEY = 'required_entitlement';

/** Mark every route on a controller (or one handler) as a paid feature. */
export const RequireEntitlement = (featureKey: string) =>
  SetMetadata(REQUIRED_ENTITLEMENT_KEY, featureKey);

@Injectable()
export class FeatureEntitlementGuard implements CanActivate {
  private readonly logger = new Logger(FeatureEntitlementGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly entitlements: EntitlementsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const featureKey = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRED_ENTITLEMENT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!featureKey) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    // INV-AUTHZ-558: a read-only school takes its own data out without a plan.
    if (isReadOnlyExport(request)) return true;
    // Both values are attached from the authenticated principal by the guards
    // that run before this one; never accept a tenant from body/query/headers.
    const tenantId = request.tenantId ?? request.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    let enabled = false;
    try {
      const entitlements =
        await this.entitlements.getTenantEntitlements(tenantId);
      enabled = entitlements.some(
        (item) => item.feature_key === featureKey && item.is_enabled === true,
      );
    } catch (error) {
      this.logger.error(
        `Unable to resolve entitlement ${featureKey} for tenant ${tenantId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new ServiceUnavailableException(
        'Unable to verify feature entitlement. Please try again.',
      );
    }

    if (enabled) return true;

    try {
      await this.entitlements.logEntitlementDenial(
        tenantId,
        request.user?.sub ?? null,
        featureKey,
        'Feature is not enabled for the tenant plan',
        `${context.getClass().name}.${context.getHandler().name}`,
      );
    } catch (error) {
      // Auditing is best-effort and must never mask the authorization denial.
      this.logger.warn(
        `Failed to audit entitlement denial for tenant ${tenantId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: 'FEATURE_NOT_ENTITLED',
      message: `Your subscription does not include ${featureKey}`,
    });
  }
}

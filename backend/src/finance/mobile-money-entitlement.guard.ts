import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { financeForbidden } from './finance-refusal';

const MOBILE_MONEY_FEATURE = 'mobile_money';
const MOBILE_MONEY_PROVIDERS = new Set(['mpesa', 'airtel', 'mtn']);
const REQUIRE_MOBILE_MONEY_KEY = 'require_mobile_money';

/** Mark an explicit M-Pesa/MoMo handler and wire its entitlement guard. */
export const RequireMobileMoney = () =>
  applyDecorators(
    SetMetadata(REQUIRE_MOBILE_MONEY_KEY, true),
    UseGuards(MobileMoneyEntitlementGuard),
  );

/**
 * Enforces the paid add-on on explicit mobile-money routes and on generic
 * provider-keyed config routes when `:provider` is mpesa/airtel/mtn.
 */
@Injectable()
export class MobileMoneyEntitlementGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly entitlements: EntitlementsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const explicit = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_MOBILE_MONEY_KEY,
      [context.getHandler(), context.getClass()],
    );
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const provider = request.params?.provider?.trim().toLowerCase();
    if (!explicit && (!provider || !MOBILE_MONEY_PROVIDERS.has(provider))) {
      return true;
    }

    const tenantId = request.tenantId ?? request.user?.tenant_id;
    if (!tenantId) throw financeForbidden('Tenant context required');

    let enabled: boolean;
    try {
      const entitlements =
        await this.entitlements.getTenantEntitlements(tenantId);
      enabled = entitlements.some(
        (item) =>
          item.feature_key === MOBILE_MONEY_FEATURE && item.is_enabled === true,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Unable to verify mobile-money entitlement. Please try again.',
      );
    }
    if (enabled) return true;

    try {
      await this.entitlements.logEntitlementDenial(
        tenantId,
        request.user?.sub ?? null,
        MOBILE_MONEY_FEATURE,
        'Feature is not enabled for the tenant plan',
        `${context.getClass().name}.${context.getHandler().name}`,
      );
    } catch {
      // Auditing must not mask the authorization denial.
    }
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: 'FEATURE_NOT_ENTITLED',
      message: `Your subscription does not include ${MOBILE_MONEY_FEATURE}`,
    });
  }
}

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { EntitlementsService } from '../entitlements/entitlements.service';

const SMS_FEATURE = 'sms_notifications';

/** Gate only the paid SMS branch of the otherwise-free notification test API. */
@Injectable()
export class NotificationTestEntitlementGuard implements CanActivate {
  constructor(private readonly entitlements: EntitlementsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const channel = (request.body as { channel?: unknown } | undefined)
      ?.channel;
    if (channel !== 'sms') return true;

    const tenantId = request.tenantId ?? request.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    let enabled: boolean;
    try {
      const entitlements =
        await this.entitlements.getTenantEntitlements(tenantId);
      enabled = entitlements.some(
        (item) =>
          item.feature_key === SMS_FEATURE && item.is_enabled === true,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Unable to verify SMS entitlement. Please try again.',
      );
    }
    if (enabled) return true;

    try {
      await this.entitlements.logEntitlementDenial(
        tenantId,
        request.user?.sub ?? null,
        SMS_FEATURE,
        'Feature is not enabled for the tenant plan',
        'NotificationTemplatesController.sendTest',
      );
    } catch {
      // The authorization denial remains authoritative if audit logging fails.
    }
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: 'FEATURE_NOT_ENTITLED',
      message: `Your subscription does not include ${SMS_FEATURE}`,
    });
  }
}

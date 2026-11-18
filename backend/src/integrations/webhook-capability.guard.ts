import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { WebhookCapability } from '../common/capabilities/webhook.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export const WEBHOOK_CAPABILITY_KEY = 'webhook:capability';
export const WEBHOOK_CAPABILITY_GRANTS = 'WEBHOOK_CAPABILITY_GRANTS';

/** Declares the one capability a webhook operation needs. */
export const RequireWebhookCapability = (capability: WebhookCapability) =>
  SetMetadata(WEBHOOK_CAPABILITY_KEY, capability);

/** Grant source (OWNER-GRANT-001 undecided): none is bound, so all deny. */
export interface WebhookCapabilityGrantSource {
  grantedCapabilities(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly WebhookCapability[]>;
}

/**
 * Deny-by-default capability guard. A role label never satisfies it; denials
 * are logged by capability name only, never by caller, tenant or webhook id.
 */
@Injectable()
export class WebhookCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(WebhookCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(WEBHOOK_CAPABILITY_GRANTS)
    private readonly grants?: WebhookCapabilityGrantSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<WebhookCapability | undefined>(
      WEBHOOK_CAPABILITY_KEY,
      context.getHandler(),
    );
    if (!required) return true;
    const user = context.switchToHttp().getRequest<Request>().user;
    const tenantId = user?.tenant_id;
    const actorId = user?.sub;
    const granted =
      this.grants && tenantId && actorId
        ? await this.grants.grantedCapabilities(tenantId, actorId)
        : [];
    if (granted.includes(required)) return true;
    this.logger.warn(`Webhook capability denied: ${required}`);
    throw new DomainException(
      ErrorCode.WEBHOOK_CAPABILITY_REQUIRED,
      'A webhook capability grant is required for this operation',
      { capability: required },
    );
  }
}

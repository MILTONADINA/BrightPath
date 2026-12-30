import type { Request } from 'express';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  WebhookCreateSubscriptionDto,
  WebhookIntentDto,
  WebhookListQueryDto,
  WebhookUpdateSubscriptionDto,
} from './dto/webhook-subscription.dto';
import { IntegrationsWebhooksKeysService } from './integrations-webhooks-keys.service';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';

/** Handler bodies of IntegrationsWebhooksController, moved unchanged apart from the receiver. */
export function create(
  subscriptions: IntegrationsWebhooksService,
  dto: WebhookCreateSubscriptionDto,
  req: Request,
) {
  return subscriptions.create(
    requireTenantId(req.user?.tenant_id),
    requireActorId(req.user?.sub),
    dto,
  );
}

export function list(
  subscriptions: IntegrationsWebhooksService,
  query: WebhookListQueryDto,
  req: Request,
) {
  return subscriptions.list(requireTenantId(req.user?.tenant_id), query);
}

export function verify(
  keys: IntegrationsWebhooksKeysService,
  id: string,
  dto: WebhookIntentDto,
  req: Request,
) {
  return keys.verify(
    requireTenantId(req.user?.tenant_id),
    requireActorId(req.user?.sub),
    id,
    dto,
  );
}

export function rotate(
  keys: IntegrationsWebhooksKeysService,
  id: string,
  dto: WebhookIntentDto,
  req: Request,
) {
  return keys.rotate(
    requireTenantId(req.user?.tenant_id),
    requireActorId(req.user?.sub),
    id,
    dto,
  );
}

export function update(
  subscriptions: IntegrationsWebhooksService,
  id: string,
  dto: WebhookUpdateSubscriptionDto,
  req: Request,
) {
  return subscriptions.update(
    requireTenantId(req.user?.tenant_id),
    requireActorId(req.user?.sub),
    id,
    dto,
  );
}

export function revoke(
  subscriptions: IntegrationsWebhooksService,
  id: string,
  dto: WebhookIntentDto,
  req: Request,
) {
  return subscriptions.revoke(
    requireTenantId(req.user?.tenant_id),
    requireActorId(req.user?.sub),
    id,
    dto,
  );
}

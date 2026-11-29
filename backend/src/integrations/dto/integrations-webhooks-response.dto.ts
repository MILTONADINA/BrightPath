import { ApiProperty } from '@nestjs/swagger';
import { WebhookSubscriptionViewDto } from './webhook-subscription.dto';

/**
 * Response shapes of the tenant webhook list and revoke routes
 * (INV-CONTRACT-023). PATCH publishes the existing
 * `WebhookSubscriptionViewDto` (`toSubscriptionView`); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `IntegrationsWebhooksService.list`: redacted views and the keyset cursor. */
export class WebhookSubscriptionPageView {
  @ApiProperty({ type: [WebhookSubscriptionViewDto] })
  data!: WebhookSubscriptionViewDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

/** `revokeSubscription` (integrations-webhooks-mutations.helper.ts), first write and replay. */
export class WebhookRevocationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, enum: ['REVOKED'] }) status!: string;
  @ApiProperty({ type: 'integer' }) cancelled_deliveries!: number;
}

/**
 * `verifyWebhookDestination` (integrations-webhooks-verify.helper.ts): the
 * result it stores in the intent row and returns, first write and replay. A
 * failed ceremony is the generic 422, so `verified` is always true here.
 */
export class WebhookVerificationView {
  @ApiProperty({ type: Boolean }) verified!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) verified_at!: string;
}

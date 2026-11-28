import { WebhookSubscriptionViewDto } from './dto/webhook-subscription.dto';
import {
  WebhookRevocationView,
  WebhookSubscriptionPageView,
} from './dto/integrations-webhooks-response.dto';

/**
 * Swagger option objects of IntegrationsWebhooksController. The 2xx of list,
 * PATCH and DELETE name the DTO the service returns (INV-CONTRACT-023); POST
 * :id/verify stays description-only (201-on-transition follow-up).
 */
export const NOT_FOUND = {
  description: 'Not admitted, or not found in this tenant and school',
};
export const CREATE_OPERATION = {
  summary: 'Create a webhook in PENDING_VERIFICATION; returns the secret once',
};
export const CREATE_422 = {
  status: 422,
  description: 'Destination not public or event type not approved',
};
export const LIST_OPERATION = {
  summary: "Keyset page (<= 100) of a school's webhooks, redacted",
};
export const LIST_200 = {
  status: 200,
  type: WebhookSubscriptionPageView,
  description: 'Redacted subscriptions and next_cursor',
};
export const VERIFY_422 = {
  status: 422,
  description: 'Verification failed (generic reason)',
};
export const ROTATE_OPERATION = {
  summary: 'Rotate the signing secret; the new secret is returned once',
};
export const UPDATE_OPERATION = {
  summary: 'Enable, disable or change allowed events (compare-and-set)',
};
export const UPDATE_200 = {
  status: 200,
  type: WebhookSubscriptionViewDto,
  description: 'Updated, redacted view',
};
export const UPDATE_409 = {
  status: 409,
  description: 'Changed elsewhere, revoked, or intent reused',
};
export const REVOKE_OPERATION = {
  summary: 'Revoke a webhook; pending deliveries stop before the next attempt',
};
export const REVOKE_200 = {
  status: 200,
  type: WebhookRevocationView,
  description: 'Revoked with the count of cancelled deliveries',
};

/**
 * Communication API — WhatsApp, Webhooks
 *
 * NOTE: The backend does not implement any of the endpoints these helpers
 * used to call (`/communication/whatsapp/send`, `/communication/webhooks*`).
 * Rather than firing guaranteed-404 requests, the helpers throw an explicit
 * "not available" error so the calling hooks surface a clean message via
 * their existing onError handlers. Re-enable by restoring the real calls
 * once the backend ships these routes.
 */

import { WHATSAPP_CAPABILITY } from '@/lib/communication-channel-capabilities';

const NOT_AVAILABLE = 'This feature is not available yet.';

/**
 * Honest-degradation flag (mirrors DOCUMENTS_WRITE_AVAILABLE): the backend has
 * no whatsapp/send route yet, so sendWhatsAppMessage always throws. Surfaces
 * cleanly disable the send UI instead of advertising a "Ready" state that can
 * never succeed. Flip to true once the backend ships the route.
 */
export { WHATSAPP_CAPABILITY };
export const WHATSAPP_AVAILABLE = WHATSAPP_CAPABILITY.available;

// ============================================================================
// WHATSAPP
// ============================================================================

export interface SendWhatsAppParams {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
  media_url?: string;
}

export async function sendWhatsAppMessage(_params: SendWhatsAppParams): Promise<never> {
  throw new Error(WHATSAPP_CAPABILITY.reason);
}

// ============================================================================
// WEBHOOK ENDPOINTS
// ============================================================================

export interface WebhookEndpoint {
  id: string;
  tenant_id: string;
  name: string;
  url: string;
  secret?: string;
  events: string[];
  is_active: boolean;
  retry_config: {
    max_retries: number;
    backoff_multiplier: number;
  };
  created_at: string;
  updated_at: string;
}

export interface WebhookDelivery {
  id: string;
  webhook_endpoint_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'success' | 'failed' | 'retrying';
  response_code?: number;
  response_body?: string;
  attempts: number;
  next_retry_at?: string;
  created_at: string;
  delivered_at?: string;
}

export async function fetchWebhookEndpoints(): Promise<WebhookEndpoint[]> {
  throw new Error(NOT_AVAILABLE);
}

export async function createWebhookEndpoint(_params: {
  name: string;
  url: string;
  events: string[];
  secret: string;
}): Promise<WebhookEndpoint> {
  throw new Error(NOT_AVAILABLE);
}

export async function updateWebhookEndpoint(
  _id: string,
  _updates: Partial<Omit<WebhookEndpoint, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>>
): Promise<WebhookEndpoint> {
  throw new Error(NOT_AVAILABLE);
}

export async function deleteWebhookEndpoint(_id: string): Promise<void> {
  throw new Error(NOT_AVAILABLE);
}

export async function fetchWebhookDeliveries(
  _webhookId: string,
  _limit = 50
): Promise<WebhookDelivery[]> {
  throw new Error(NOT_AVAILABLE);
}

export async function retryWebhookDelivery(_deliveryId: string): Promise<WebhookDelivery> {
  throw new Error(NOT_AVAILABLE);
}

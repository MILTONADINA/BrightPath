/**
 * Communication API — WhatsApp, Webhooks
 */

import { backendApi } from '../backendApi';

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

export async function sendWhatsAppMessage(params: SendWhatsAppParams) {
  const { data } = await backendApi.post('/communication/whatsapp/send', params);
  return data;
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
  const { data } = await backendApi.get<WebhookEndpoint[]>('/communication/webhooks');
  return data;
}

export async function createWebhookEndpoint(params: {
  name: string;
  url: string;
  events: string[];
  secret: string;
}): Promise<WebhookEndpoint> {
  const { data } = await backendApi.post<WebhookEndpoint>('/communication/webhooks', params);
  return data;
}

export async function updateWebhookEndpoint(
  id: string,
  updates: Partial<Omit<WebhookEndpoint, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>>
): Promise<WebhookEndpoint> {
  const { data } = await backendApi.patch<WebhookEndpoint>(
    `/communication/webhooks/${id}`,
    updates
  );
  return data;
}

export async function deleteWebhookEndpoint(id: string): Promise<void> {
  await backendApi.delete(`/communication/webhooks/${id}`);
}

export async function fetchWebhookDeliveries(
  webhookId: string,
  limit = 50
): Promise<WebhookDelivery[]> {
  const { data } = await backendApi.get<WebhookDelivery[]>(
    `/communication/webhooks/${webhookId}/deliveries`,
    { params: { limit } }
  );
  return data;
}

export async function retryWebhookDelivery(deliveryId: string): Promise<WebhookDelivery> {
  const { data } = await backendApi.post<WebhookDelivery>(
    `/communication/webhooks/deliveries/${deliveryId}/retry`
  );
  return data;
}

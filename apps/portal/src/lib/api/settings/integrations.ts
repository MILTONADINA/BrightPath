/**
 * Settings API — Integration settings (SMS, M-Pesa, WhatsApp, Email, SSO, Payment Gateways, AI detailed)
 */

import { backendApi } from '../backendApi';

// ============================================================================
// SMS
// ============================================================================

// READ shape of `GET /settings/integrations/sms` (backend safeApiKeyView, R11-10).
// The secret `api_key_encrypted` is stripped from the response; a boolean
// `is_configured` is returned in its place. The secret is sent on POST only.
export interface SmsSettings {
  id: string;
  tenant_id: string;
  provider: string;
  sender_id?: string | null;
  is_active?: boolean;
  daily_limit?: number | null;
  /** True when an API key is stored server-side (secret never returned). */
  is_configured: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UpsertSmsSettingsPayload {
  provider: string;
  api_key?: string;
  sender_id?: string;
  is_active?: boolean;
  daily_limit?: number;
}

export async function fetchSmsSettings(): Promise<SmsSettings | null> {
  const { data } = await backendApi.get<SmsSettings | null>('/settings/integrations/sms');
  return data;
}

export async function upsertSmsSettings(
  input: UpsertSmsSettingsPayload
): Promise<SmsSettings> {
  const { data } = await backendApi.post<SmsSettings>('/settings/integrations/sms', input);
  return data;
}

// ============================================================================
// MPESA
// ============================================================================

// READ shape of `GET /settings/integrations/mpesa` (backend safeMpesaView, R11-10).
// The secrets `consumer_secret` and `passkey` are stripped from the response; a
// boolean `is_configured` is returned in their place. Secrets are sent on POST only.
export interface MpesaSettings {
  id: string;
  tenant_id: string;
  consumer_key?: string | null;
  environment?: string | null;
  shortcode?: string | null;
  /** True when credentials are stored server-side (secrets never returned). */
  is_configured: boolean;
  created_at?: string;
  updated_at?: string;
}

// WRITE payload for `POST /settings/integrations/mpesa`. Secrets are optional:
// omitting `consumer_secret`/`passkey` preserves the stored value server-side
// (preserve-on-empty), so a blank secret input must not wipe stored credentials.
export interface UpsertMpesaSettingsPayload {
  consumer_key: string;
  consumer_secret?: string;
  passkey?: string;
  environment?: string;
  shortcode?: string;
}

export async function fetchMpesaSettings(): Promise<MpesaSettings | null> {
  const { data } = await backendApi.get<MpesaSettings | null>('/settings/integrations/mpesa');
  return data;
}

export async function upsertMpesaSettings(
  input: UpsertMpesaSettingsPayload
): Promise<MpesaSettings> {
  const { data } = await backendApi.post<MpesaSettings>('/settings/integrations/mpesa', input);
  return data;
}

// ============================================================================
// WHATSAPP
// ============================================================================

// READ shape of `GET /settings/integrations/whatsapp` (backend safeApiKeyView, R11-10).
// The secret `api_key_encrypted` is stripped from the response; a boolean
// `is_configured` is returned in its place. The secret is sent on POST only.
export interface WhatsappSettings {
  id: string;
  tenant_id: string;
  provider?: string | null;
  phone_number_id?: string | null;
  business_account_id?: string | null;
  is_active?: boolean;
  /** True when an API key is stored server-side (secret never returned). */
  is_configured: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UpsertWhatsappSettingsPayload {
  provider?: string;
  api_key?: string;
  phone_number_id?: string;
  business_account_id?: string;
  is_active?: boolean;
}

export async function fetchWhatsappSettings(): Promise<WhatsappSettings | null> {
  const { data } = await backendApi.get<WhatsappSettings | null>('/settings/integrations/whatsapp');
  return data;
}

export async function upsertWhatsappSettings(
  input: UpsertWhatsappSettingsPayload
): Promise<WhatsappSettings> {
  const { data } = await backendApi.post<WhatsappSettings>('/settings/integrations/whatsapp', input);
  return data;
}

// ============================================================================
// EMAIL
// ============================================================================

export interface EmailSettings {
  id?: string;
  tenant_id: string;
  provider: string;
  smtp_host?: string;
  smtp_port?: number;
  smtp_username?: string;
  smtp_password?: string;
  from_email?: string;
  from_name?: string;
  use_tls?: boolean;
  use_ssl?: boolean;
  is_enabled: boolean;
}

// R48-04: backend exposes only /settings/integrations/{sms,mpesa,whatsapp} (no
// email/sso routes) — gate these dead 404'ing writes behind availability flags.
export const EMAIL_INTEGRATION_AVAILABLE = false;
export const SSO_INTEGRATION_AVAILABLE = false;

export async function fetchEmailSettings(): Promise<EmailSettings | null> {
  try {
    const { data } = await backendApi.get<EmailSettings | null>('/settings/integrations/email');
    return data;
  } catch {
    return null;
  }
}

export async function upsertEmailSettings(
  input: Partial<EmailSettings>
): Promise<EmailSettings> {
  if (!EMAIL_INTEGRATION_AVAILABLE) throw new Error('Email integration is not available yet');
  const { data } = await backendApi.post<EmailSettings>('/settings/integrations/email', input);
  return data;
}

export async function testEmailConnection(
  config: Record<string, unknown>
): Promise<{ success: boolean; message?: string }> {
  if (!EMAIL_INTEGRATION_AVAILABLE) throw new Error('Email integration is not available yet');
  const { data } = await backendApi.post<{ success: boolean; message?: string }>(
    '/settings/integrations/email/test',
    config
  );
  return data;
}

// ============================================================================
// SSO
// ============================================================================

export interface SsoSettings {
  id?: string;
  tenant_id: string;
  provider_type: 'oauth' | 'saml';
  provider?: string;
  client_id?: string;
  client_secret?: string;
  redirect_uri?: string;
  entity_id?: string;
  sso_url?: string;
  certificate?: string;
  attribute_mapping?: Record<string, unknown>;
  is_enabled: boolean;
  updated_at?: string;
}

export async function fetchSsoSettings(): Promise<SsoSettings | null> {
  try {
    const { data } = await backendApi.get<SsoSettings | null>('/settings/integrations/sso');
    return data;
  } catch {
    return null;
  }
}

export async function upsertSsoSettings(
  input: Partial<SsoSettings>
): Promise<SsoSettings> {
  if (!SSO_INTEGRATION_AVAILABLE) throw new Error('SSO integration is not available yet');
  const { data } = await backendApi.post<SsoSettings>('/settings/integrations/sso', input);
  return data;
}

// ============================================================================
// PAYMENT GATEWAYS
// ============================================================================

export interface PaymentGatewayConfig {
  id?: string;
  tenant_id?: string;
  provider: string;
  config?: Record<string, unknown>;
  is_active?: boolean;
  is_test_mode?: boolean;
  created_at?: string;
  updated_at?: string;
}

export async function fetchPaymentGateway(
  provider: string
): Promise<PaymentGatewayConfig | null> {
  try {
    const { data } = await backendApi.get<PaymentGatewayConfig | null>(
      '/settings/integrations/payment-gateways',
      { params: { provider } }
    );
    return data;
  } catch {
    return null;
  }
}

export async function upsertPaymentGateway(
  input: Partial<PaymentGatewayConfig>
): Promise<PaymentGatewayConfig> {
  const { data } = await backendApi.post<PaymentGatewayConfig>(
    '/settings/integrations/payment-gateways',
    input
  );
  return data;
}

// ============================================================================
// AI SETTINGS (Detailed)
// ============================================================================

export interface AISettingsDetailed {
  id?: string;
  tenant_id?: string;
  summaries_enabled?: boolean;
  templates_enabled?: boolean;
  heuristics_enabled?: boolean;
  ocr_enabled?: boolean;
  speech_enabled?: boolean;
  study_aids_enabled?: boolean;
  student_privacy_mode?: boolean;
  default_tts_language?: string;
  default_stt_language?: string;
  created_at?: string;
  updated_at?: string;
}

export async function fetchAISettingsDetailed(): Promise<AISettingsDetailed | null> {
  try {
    const { data } = await backendApi.get<AISettingsDetailed | null>('/settings/ai/detailed');
    return data;
  } catch {
    return null;
  }
}

export async function upsertAISettingsDetailed(
  input: Partial<AISettingsDetailed>
): Promise<AISettingsDetailed> {
  const { data } = await backendApi.post<AISettingsDetailed>('/settings/ai/detailed', input);
  return data;
}

export async function updateAISettingsDetailed(
  updates: Partial<AISettingsDetailed>
): Promise<void> {
  await backendApi.patch('/settings/ai/detailed', updates);
}

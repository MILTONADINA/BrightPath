/**
 * M-Pesa/Integrations API Service
 *
 * Handles M-Pesa configuration.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface MpesaSettings {
  id: string;
  shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  environment: 'sandbox' | 'production';
  is_enabled: boolean;
}

export interface MpesaFormData {
  shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  is_sandbox: boolean;
  is_enabled: boolean;
}

// ============================================================================
// API FUNCTIONS
// ============================================================================

/**
 * Fetch M-Pesa settings for tenant
 */
export async function fetchMpesaSettings(_tenantId?: string): Promise<MpesaSettings | null> {
  const { data } = await backendApi.get<MpesaSettings | null>('/integrations/mpesa');
  return data;
}

/**
 * Save M-Pesa settings
 */
export async function saveMpesaSettings(
  _tenantId: string,
  formData: MpesaFormData,
  existingId?: string
): Promise<void> {
  const payload = {
    shortcode: formData.shortcode.trim(),
    consumer_key: formData.consumer_key.trim(),
    consumer_secret: formData.consumer_secret.trim(),
    passkey: formData.passkey.trim(),
    environment: formData.is_sandbox ? 'sandbox' : 'production',
    is_enabled: formData.is_enabled,
  };

  if (existingId) {
    await backendApi.patch(`/integrations/mpesa/${existingId}`, payload);
  } else {
    await backendApi.post('/integrations/mpesa', payload);
  }
}

/**
 * Test M-Pesa connection
 */
export async function testMpesaConnection(params: {
  shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  is_sandbox: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const { data } = await backendApi.post<{ success: boolean; error?: string }>(
    '/integrations/mpesa/test',
    params
  );
  return data;
}

// ============================================================================
// BANK ACCOUNT SETTINGS
// ============================================================================

export interface BankAccountSettings {
  id?: string;
  tenant_id?: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  swift_code?: string;
  branch_name?: string;
  payment_instructions?: string;
  currency: string;
  country_code: string;
  is_active: boolean;
  is_default: boolean;
}

export async function fetchBankAccountSettings(
  _tenantId?: string
): Promise<BankAccountSettings | null> {
  const { data } = await backendApi.get<BankAccountSettings | null>(
    '/integrations/bank-accounts/default'
  );
  return data;
}

export async function saveBankAccountSettings(
  settings: Omit<BankAccountSettings, 'id'>
): Promise<void> {
  await backendApi.post('/integrations/bank-accounts', settings);
}

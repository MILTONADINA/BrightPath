/**
 * Payments API
 *
 * Centralized payment-related database operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { getAuthenticatedUserId } from '@/lib/api/authenticated-user';
import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface PlatformStripeSettings {
  enabled: boolean;
  publishable_key: string;
  secret_key?: string;
}

export interface CurrentProfile {
  id: string;
  tenant_id: string;
  full_name?: string;
  email?: string;
}

// ============================================================================
// PLATFORM SETTINGS
// ============================================================================

/**
 * Get platform Stripe settings for subscription payments
 */
export async function getPlatformStripeSettings(): Promise<PlatformStripeSettings | null> {
  const { data } = await backendApi.get<PlatformStripeSettings | null>('/platform/stripe-settings');
  return data;
}

// ============================================================================
// PROFILE
// ============================================================================

/**
 * Get current user's profile for payment operations
 * FR-011: the signed-in user comes from the BFF principal; no provider call.
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  if (!(await getAuthenticatedUserId())) return null;

  const { data } = await backendApi.get<CurrentProfile>('/users/me/profile');
  return data;
}

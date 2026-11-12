/**
 * Payments API
 *
 * Centralized payment-related database operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { getPortalAuthUser } from '@/lib/bff/web-session/principal-identity';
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
 * Get current user's profile for payment operations (FR-005: the signed-in
 * check uses the BFF principal in BFF mode; the profile comes from NestJS).
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const { user, error } = await getPortalAuthUser();
  if (error) throw error;
  if (!user) return null;

  const { data } = await backendApi.get<CurrentProfile>('/users/me/profile');
  return data;
}

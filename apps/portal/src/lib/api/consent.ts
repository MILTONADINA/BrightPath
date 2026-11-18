/**
 * Consent Management API
 *
 * Centralized API for GDPR/data protection consent operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface Consent {
  id: string;
  consent_type: string;
  granted: boolean;
  granted_at: string | null;
  legal_basis: string;
  version: number;
}

// ============================================================================
// USER CONTEXT
// ============================================================================

/**
 * Get current user for consent operations via backend
 */
export async function getCurrentUserForConsent() {
  try {
    const { data } = await backendApi.get<{ id: string; email: string } | null>('/users/me/profile');
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// CONSENT OPERATIONS
// ============================================================================

/**
 * Load all consents for user
 */
export async function loadUserConsents(userId: string): Promise<Consent[]> {
  const { data } = await backendApi.get<Consent[]>(`/gdpr/consents/${userId}`);
  return data || [];
}

/**
 * Update an existing consent
 */
export async function updateExistingConsent(
  consentId: string,
  granted: boolean
): Promise<void> {
  await backendApi.patch(`/gdpr/consents/${consentId}`, { granted });
}

/**
 * Create a new consent record
 */
export async function createConsent(
  userId: string,
  consentType: string,
  granted: boolean
): Promise<void> {
  await backendApi.post('/gdpr/consents', { userId, consentType, granted });
}

// ============================================================================
// DATA RIGHTS OPERATIONS
// ============================================================================

/**
 * Request data export (GDPR right to data portability)
 */
export async function requestDataExport(userId: string): Promise<void> {
  await backendApi.post('/gdpr/data-export', { userId, format: 'json' });
}

/**
 * Ask the school to erase the signed-in user's own data. The backend opens a
 * review case; nothing is deleted until the school approves it, and
 * attendance, grades and payment records are kept (DEC-ERASURE). The subject
 * is the signed-in user, never a client-chosen id.
 */
export async function requestDataErasure(reason: string | null): Promise<void> {
  await backendApi.post('/gdpr/me/data-erasure', { reason });
}

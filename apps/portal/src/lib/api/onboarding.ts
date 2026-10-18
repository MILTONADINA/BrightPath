/**
 * Onboarding API Service
 *
 * Handles onboarding state operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { getUser, updateUser } from '@/lib/auth/authService';

// ============================================================================
// TYPES
// ============================================================================

export interface OnboardingState {
  id: string;
  user_id: string;
  tenant_id: string | null;
  persona: string;
  current_step: number | null;
  total_steps: number | null;
  completed_steps: string[];
  skipped_steps: string[];
  metadata: Record<string, unknown> | null;
  started_at: string | null;
  completed_at: string | null;
  last_updated_at: string | null;
}

export interface UpdateOnboardingStateInput {
  persona?: string;
  current_step?: number;
  completed_steps?: string[];
  skipped_steps?: string[];
  metadata?: Record<string, unknown>;
}

// ============================================================================
// USER CONTEXT FOR ONBOARDING
// ============================================================================

/**
 * Get current user for onboarding
 */
export async function getCurrentOnboardingUser() {
  return getUser();
}

/**
 * Update user setup type metadata
 */
export async function updateUserSetupType(setupType: 'single' | 'group') {
  return updateUser({ data: { setup_type: setupType } });
}

// ============================================================================
// ONBOARDING STATE - NEW BACKEND ENDPOINTS
// ============================================================================

/**
 * Get current user's onboarding state
 * Uses: GET /organization/onboarding-state
 */
export async function getMyOnboardingState(): Promise<OnboardingState | null> {
  const { data } = await backendApi.get<OnboardingState | null>(
    '/organization/onboarding-state'
  );
  return data;
}

/**
 * Update current user's onboarding state
 * Uses: PATCH /organization/onboarding-state
 */
export async function updateMyOnboardingState(
  input: UpdateOnboardingStateInput
): Promise<OnboardingState> {
  const { data } = await backendApi.patch<OnboardingState>(
    '/organization/onboarding-state',
    input
  );
  return data;
}

/**
 * Mark current step as complete and advance
 */
export async function advanceOnboardingStep(
  currentStep: number,
  stepName: string,
  metadata?: Record<string, unknown>
): Promise<OnboardingState> {
  const { data } = await backendApi.patch<OnboardingState>(
    '/organization/onboarding-state',
    {
      current_step: currentStep + 1,
      completed_steps: [stepName],
      metadata,
    }
  );
  return data;
}

/**
 * Skip the current step
 */
export async function skipOnboardingStep(
  currentStep: number,
  stepName: string
): Promise<OnboardingState> {
  const { data } = await backendApi.patch<OnboardingState>(
    '/organization/onboarding-state',
    {
      current_step: currentStep + 1,
      skipped_steps: [stepName],
    }
  );
  return data;
}

/**
 * Mark onboarding as fully complete
 * Uses: POST /organization/onboarding-complete
 */
export async function completeOnboarding(): Promise<OnboardingState> {
  const { data } = await backendApi.post<OnboardingState>(
    '/organization/onboarding-complete'
  );
  return data;
}

// ============================================================================
// LEGACY FUNCTIONS - Use getMyOnboardingState instead
// ============================================================================

/**
 * @deprecated Use getMyOnboardingState instead
 * Check if end user onboarding is complete
 */
export async function checkEndUserOnboardingComplete(_userId: string): Promise<boolean> {
  const state = await getMyOnboardingState();
  return state?.completed_at !== null;
}

/**
 * @deprecated Use getMyOnboardingState instead
 * Check if owner onboarding is complete
 */
export async function checkOwnerOnboardingComplete(_userId: string): Promise<boolean> {
  const state = await getMyOnboardingState();
  return state?.completed_at !== null;
}

/**
 * @deprecated Use getMyOnboardingState instead
 * Check if school admin onboarding is complete
 */
export async function checkSchoolAdminOnboardingComplete(_userId: string): Promise<boolean> {
  const state = await getMyOnboardingState();
  return state?.completed_at !== null;
}

/**
 * @deprecated Use getMyOnboardingState instead
 */
export async function getOnboardingState(
  _userId: string,
  _persona: string
): Promise<OnboardingState | null> {
  return getMyOnboardingState();
}

/**
 * @deprecated Use getMyOnboardingState instead
 */
export async function getOnboardingStateMetadata(
  _userId: string,
  _persona: string
): Promise<Record<string, unknown> | null> {
  const state = await getMyOnboardingState();
  return state?.metadata || null;
}

/**
 * @deprecated Use updateMyOnboardingState instead
 */
export async function updateOnboardingStateMetadata(
  _userId: string,
  _persona: string,
  metadata: Record<string, unknown>
): Promise<void> {
  await updateMyOnboardingState({ metadata });
}

// ============================================================================
// TENANT CONTEXT FUNCTIONS
// ============================================================================

/**
 * Get user's tenant ID from current session
 */
export async function getUserTenantId(): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ tenant_id: string | null }>('/organization/current');
    return data?.tenant_id || null;
  } catch {
    return null;
  }
}

/**
 * Get tenant's currency
 */
export async function getTenantCurrency(): Promise<string> {
  const { data } = await backendApi.get<{ currency?: string | null }>(
    '/organization/settings',
  );
  const currency = data?.currency?.trim();
  if (!currency) throw new Error('Tenant currency is unavailable');
  return currency;
}

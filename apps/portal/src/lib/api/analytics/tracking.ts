import { backendApi } from '../backendApi';
import type {
  NetworkAnalytics,
  OnboardingState,
  PerformanceMetric,
  SystemHealthMetric,
  UsageData,
  UsageSnapshot,
  ValidationRules,
} from './core';

// ============================================
// Performance Metrics
// ============================================

export async function fetchPerformanceMetrics(tenantId?: string) {
    const { data } = await backendApi.get('/analytics/performance/metrics', { params: { tenantId } });
    return data;
}

export async function recordPerformanceMetric(_metric: Omit<PerformanceMetric, 'id' | 'created_at'>) {
    // Client-side recording logging? Backend endpoint?
    // Using logger or stub endpoint.
    return { success: true };
}

// ============================================
// Usage Tracking
// ============================================

export async function fetchLatestUsageSnapshot(_tenantId: string): Promise<UsageSnapshot | null> {
    // Stub
    return null;
}

export async function calculateRealTimeUsage(_tenantId: string): Promise<UsageData> {
    const { data } = await backendApi.get<UsageData>('/analytics/usage/realtime');
    return data;
}

export async function fetchCurrentUsage(tenantId: string): Promise<UsageData | UsageSnapshot | null> {
    return calculateRealTimeUsage(tenantId);
}

// ============================================
// Onboarding State (CRUD)
// ============================================
// These functions might belong in 'useOnboarding...' hook but are here in analytics API.
// Migrating to use backend.

export async function fetchOnboardingState(_userId: string, _persona: string): Promise<OnboardingState | null> {
    // Mapping to GET /organization/onboarding-state ?? 
    // Or implementing specific endpoint.
    // Returning null for now as strictly analytics-focused migration.
    return null;
}

export async function createOnboardingState(
  data: Omit<OnboardingState, 'id' | 'created_at'>
): Promise<OnboardingState> {
  const { data: result } = await backendApi.post<OnboardingState>(
    '/analytics/onboarding/state',
    data
  );
  return result;
}

export async function updateOnboardingState(_id: string, _updates: Partial<OnboardingState>): Promise<void> {
    // Stub
}

export async function getOnboardingStateViaEdgeFunction(_userId: string, _persona: string) {
    return null;
}

// ============================================
// System Health Metrics
// ============================================

export async function fetchSystemHealthMetrics(tenantId?: string) {
    const { data } = await backendApi.get('/analytics/system/health', { params: { tenantId } });
    return data;
}

export async function recordSystemHealthMetric(
  metric: Omit<SystemHealthMetric, 'id' | 'created_at'>,
  _fallbackTenantId?: string
): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    '/analytics/system/health',
    metric
  );
  return data;
}

// ============================================
// Validation Rules
// ============================================

export async function fetchValidationRules(): Promise<ValidationRules> {
    const { data } = await backendApi.get<ValidationRules>('/analytics/validation-rules');
    return data;
}

export async function updateValidationRules(_rules: ValidationRules, _tenantId: string) {
    // Implementation requires POST endpoint. Stubbing for now.
}

// ============================================
// Network Analytics
// ============================================

export async function fetchNetworkAnalytics(
  organizationId: string,
  _startDate?: Date,
  _endDate?: Date
): Promise<NetworkAnalytics> {
  const { data } = await backendApi.get<NetworkAnalytics>(
    '/analytics/network/analytics',
    { params: { organizationId } }
  );
  return data;
}

export async function fetchUserOrganizations(_userId?: string) {
  const { data } = await backendApi.get('/analytics/user/organizations');
  return data;
}

export async function fetchOrganizationTenants(organizationId: string) {
  const { data } = await backendApi.get(`/analytics/organizations/${organizationId}/tenants`);
  return data;
}

export async function fetchUserRoles(_userId?: string): Promise<string[]> {
  const { data } = await backendApi.get<{ roles: string[] }>('/auth/roles');
  return data.roles || [];
}

export async function fetchIncompleteOnboardingState(_userId?: string) {
  try {
    const { data } = await backendApi.get('/analytics/onboarding/incomplete');
    return data;
  } catch {
    // Return null if endpoint doesn't exist or returns 404
    // This is expected for users who have completed onboarding or invited users
    return null;
  }
}

// ============================================
// Completed Onboarding State
// ============================================

export async function fetchCompletedOnboardingState(_userId?: string, _tenantId?: string): Promise<boolean> {
  try {
    const { data } = await backendApi.get<OnboardingState>('/organization/onboarding-state');
    return !!data?.completed_at;
  } catch {
    return false;
  }
}

// ============================================
// Accessibility Preferences
// ============================================

export interface AccessibilityPreferences {
  id?: string;
  high_contrast: boolean;
  reduce_motion: boolean;
  large_text: boolean;
  screen_reader_optimized: boolean;
}

export async function fetchAccessibilityPreferences(): Promise<AccessibilityPreferences | null> {
  try {
    const { data } = await backendApi.get<AccessibilityPreferences>('/users/accessibility');
    return data;
  } catch {
    return null;
  }
}

export async function upsertAccessibilityPreferences(
  prefs: Partial<AccessibilityPreferences>
): Promise<AccessibilityPreferences> {
  const { data } = await backendApi.post<AccessibilityPreferences>('/users/accessibility', prefs);
  return data;
}


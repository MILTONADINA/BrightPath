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

export async function fetchOnboardingState(_userId: string, persona: string): Promise<OnboardingState | null> {
    // This endpoint returns the caller's actual persisted rows. The older
    // organization GET may synthesize completion from tenant presence.
    const { data } = await backendApi.get<OnboardingState[]>('/onboarding/state');
    return Array.isArray(data) ? (data.find((state) => state.persona === persona) ?? null) : null;
}

export async function createOnboardingState(
  data: Omit<OnboardingState, 'id' | 'created_at'>
): Promise<OnboardingState> {
  // Only the DTO-whitelisted fields may be posted. The backend derives user_id
  // from the JWT and sets tenant_id/timestamps server-side; including
  // user_id/tenant_id/started_at/completed_at/last_updated_at here would trip
  // the global ValidationPipe (forbidNonWhitelisted) and 400 the request.
  const body = {
    persona: data.persona,
    current_step: data.current_step,
    total_steps: data.total_steps,
    completed_steps: data.completed_steps,
    skipped_steps: data.skipped_steps,
    correlation_id: data.correlation_id,
    metadata: data.metadata ?? {},
  };
  const { data: result } = await backendApi.post<OnboardingState>(
    '/analytics/onboarding/state',
    body
  );
  return result;
}

export async function updateOnboardingState(_id: string, updates: Partial<OnboardingState>): Promise<void> {
    const body: {
      persona?: string;
      current_step?: number;
      completed_steps?: string[];
      skipped_steps?: string[];
      metadata?: Record<string, unknown>;
    } = {};
    if (updates.persona !== undefined) body.persona = updates.persona;
    if (updates.current_step !== undefined && updates.current_step >= 1) body.current_step = updates.current_step;
    if (updates.completed_steps !== undefined) body.completed_steps = updates.completed_steps.map(String);
    if (updates.skipped_steps !== undefined) body.skipped_steps = updates.skipped_steps.map(String);
    if (updates.metadata !== undefined) body.metadata = updates.metadata;

    if (Object.keys(body).length > 0) {
      await backendApi.patch('/organization/onboarding-state', body);
    }
    if (updates.completed_at) {
      await backendApi.post('/organization/onboarding-complete');
    }
}

export async function getOnboardingStateViaEdgeFunction(_userId: string, _persona: string) {
    return null;
}

// ============================================
// System Health Metrics
// ============================================

export async function fetchSystemHealthMetrics(
    tenantId?: string,
): Promise<SystemHealthMetric[]> {
    const { data } = await backendApi.get('/analytics/system/health', { params: { tenantId } });
    // Backend returns a snapshot object ({database, tableCount, timestamp}), not
    // an array of metric rows. If it ever returns an array, pass it through;
    // otherwise adapt the snapshot into the SystemHealthMetric[] shape the UI expects.
    if (Array.isArray(data)) return data as SystemHealthMetric[];
    const inner = (data as { data?: unknown })?.data;
    if (Array.isArray(inner)) return inner as SystemHealthMetric[];

    const snapshot = (data ?? {}) as {
        database?: string;
        tableCount?: number;
        timestamp?: string;
    };
    const recordedAt = snapshot.timestamp ?? new Date().toISOString();
    const base = {
        tenant_id: tenantId ?? '',
        metadata: {},
        recorded_at: recordedAt,
        created_at: recordedAt,
    };
    return [
        {
            ...base,
            id: 'database',
            metric_type: 'database',
            value: snapshot.database === 'connected' ? 1 : 0,
            unit: snapshot.database ?? 'unknown',
        },
        {
            ...base,
            id: 'table_count',
            metric_type: 'table_count',
            value: Number(snapshot.tableCount) || 0,
            unit: 'tables',
        },
    ];
}

// System health is a read-only, server-computed snapshot (database connection
// state + table count). There is no backend @Post('system/health') handler, so
// the former recordSystemHealthMetric write path 404'd and has been removed.

// ============================================
// Validation Rules
// ============================================

export async function fetchValidationRules(): Promise<ValidationRules> {
    const { data } = await backendApi.get<ValidationRules>('/analytics/validation-rules');
    return data;
}

export async function updateValidationRules(rules: ValidationRules, _tenantId: string) {
    // PUT /analytics/validation-rules persists to system_settings, tenant-scoped
    // server-side from the JWT. _tenantId is never sent (resolved on the server).
    const { data } = await backendApi.put<ValidationRules>('/analytics/validation-rules', rules);
    return data;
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

interface OrgRow {
  id: string;
  name?: string;
}

export async function fetchUserOrganizations(_userId?: string) {
  // Backend lists organizations for the owner's tenant via `/owner/organizations`.
  // Adapt each org row into the membership shape the dashboard expects
  // ({ organization_id, role, organizations: { id, name } }).
  const { data } = await backendApi.get('/owner/organizations');
  const rows: OrgRow[] = Array.isArray(data)
    ? data
    : ((data as { data?: OrgRow[] })?.data ?? []);
  return rows.map((o) => ({
    id: o.id,
    role: 'owner',
    organization_id: o.id,
    organizations: { id: o.id, name: o.name ?? '' },
  }));
}

interface SchoolRow {
  id: string;
  name?: string;
  level?: string | null;
  is_active?: boolean | null;
}

export async function fetchOrganizationTenants(organizationId: string) {
  // No dedicated analytics endpoint; the owner controller lists schools under an
  // organization. Adapt school rows into the tenant shape the dashboard renders.
  const { data } = await backendApi.get(`/owner/organizations/${organizationId}/schools`);
  const rows: SchoolRow[] = Array.isArray(data)
    ? data
    : ((data as { data?: SchoolRow[] })?.data ?? []);
  return rows.map((s) => ({
    id: s.id,
    name: s.name ?? '',
    institution_level: s.level ?? undefined,
    plan_instances: [{ status: s.is_active === false ? 'inactive' : 'active' }],
  }));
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

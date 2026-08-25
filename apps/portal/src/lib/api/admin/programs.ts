/**
 * Admin API - Programs Management Page, Activity Logs & Cost Monitoring
 */

import { backendApi } from '../backendApi';
import { fetchAllAcademicPrograms } from '../academic-program-pages';
import { fetchSecurityAuditEvents } from '../sessions/mfa-and-devices';

// ============================================================================
// PROGRAMS MANAGEMENT PAGE
// ============================================================================

export interface ProgramDetail {
    id: string;
    program_code: string;
    program_name: string;
    program_type: string;
    faculty: string | null;
    department: string | null;
    duration_years: number;
    credit_hours_required: number | null;
    description: string | null;
    is_active: boolean;
    created_at: string;
}

export interface ProgramFormData {
    program_code: string;
    program_name: string;
    program_type: string;
    faculty: string;
    department: string;
    duration_years: string;
    credit_hours_required: string;
    description: string;
    is_active: boolean;
}

/**
 * Fetch programs with full details
 */
interface ProgramResponse {
  id: string;
  program_name?: string;
  program_code?: string;
  program_type?: string;
  faculty?: string | null;
  department?: string | null;
  duration_years?: number;
  credit_hours_required?: number | null;
  description?: string | null;
  is_active?: boolean;
  created_at?: string;
}

export async function fetchProgramsWithDetails(organizationId: string): Promise<ProgramDetail[]> {
    const rows = await fetchAllAcademicPrograms<ProgramResponse>(organizationId);
    return rows.map((p) => ({
        id: p.id,
        program_name: p.program_name || '',
        program_code: p.program_code || '',
        program_type: p.program_type || 'Standard',
        faculty: p.faculty || null,
        department: p.department || null,
        duration_years: p.duration_years || 0,
        credit_hours_required: p.credit_hours_required || null,
        description: p.description || null,
        is_active: p.is_active ?? true,
        created_at: p.created_at || '',
    }));
}

/**
 * Fetch program enrollment counts
 */
export async function fetchProgramEnrollmentCounts(
    _tenantId: string
): Promise<Record<string, number>> {
    const { data } = await backendApi.get('/academic/programs/enrollment-counts');
    return data;
}

/**
 * Save program (create or update)
 */
export async function saveProgramWithDetails(
    _tenantId: string,
    schoolId: string,
    data: ProgramFormData,
    existingId?: string
): Promise<void> {
    // Map the form onto the backend CreateProgramDto/UpdateProgramDto contract.
    // The POST runs under whitelist + forbidNonWhitelisted, so legacy
    // code/name/tenant_id fields 400 and the required program_* fields and
    // numeric duration_years must be supplied. tenant_id is derived server-side.
    const durationYears = Number.parseFloat(data.duration_years);
    const creditHours = Number.parseInt(data.credit_hours_required, 10);
    const payload = {
        organization_id: schoolId,
        program_code: data.program_code,
        program_name: data.program_name,
        program_type: data.program_type,
        faculty: data.faculty || undefined,
        department: data.department || undefined,
        duration_years: Number.isFinite(durationYears) ? durationYears : 0,
        credit_hours_required: Number.isFinite(creditHours) ? creditHours : undefined,
        description: data.description || undefined,
        is_active: data.is_active,
    };

    if (existingId) {
        await backendApi.patch(`/academic/programs/${existingId}`, payload);
    } else {
        await backendApi.post('/academic/programs', payload);
    }
}

// ============================================================================
// ACTIVITY LOGS
// ============================================================================

export interface ActivityLog {
    id: string;
    event_type: string;
    description: string | null;
    severity: string;
    user_id?: string | null;
    metadata?: Record<string, unknown>;
    created_at: string;
}

/**
 * Fetch recent admin activity
 */
export async function fetchAdminRecentActivity(limit = 5): Promise<ActivityLog[]> {
    return fetchSecurityAuditEvents(limit);
}

// ============================================================================
// Cost Monitoring
// ============================================================================

export interface CostMetricsData {
  apiRequests: { current: number; estimated: number; limit: number | null };
  databaseSize: { current: number; estimated: number; limit: number | null };
  storage: { current: number; estimated: number; limit: number | null };
  realtimeConnections: { current: number; estimated: number; limit: number | null };
  estimatedMonthlyCost: number;
  costBreakdown: { database: number; storage: number; api: number; realtime: number };
}

/**
 * The cost-monitoring backend (GET /admin/cost-metrics) is not yet implemented —
 * there is no such route anywhere in backend/src (the only metrics routes are
 * GET /organization/metrics and GET /platform/metrics, which serve different
 * payloads). Until the route ships, COST_METRICS_AVAILABLE is false so the
 * Monitoring page's "Cost" tab renders an honest "coming soon" empty state
 * instead of firing a request that always 404s and surfacing a destructive
 * "Failed to load cost metrics" alert (mirrors MAINTENANCE_WRITE_AVAILABLE /
 * VISITOR_WRITE_AVAILABLE). Flip the flag once the backend route lands.
 */
export const COST_METRICS_AVAILABLE = false;

export async function fetchCostMetrics(): Promise<CostMetricsData> {
  const { data } = await backendApi.get<CostMetricsData>('/admin/cost-metrics');
  return data;
}

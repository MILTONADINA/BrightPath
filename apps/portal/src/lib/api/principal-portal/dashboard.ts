/**
 * Principal Portal - Dashboard & Grade Release
 */

import { backendApi } from "../backendApi";

export const principalPortalService = {
  async getPendingApprovals(schoolId: string): Promise<{ assessments: number; expenses: number; leaveRequests: number }> {
    try {
      const { data } = await backendApi.get<{ assessments: number; expenses: number; leaveRequests: number }>(`/principal/approvals/counts`, { params: { schoolId } });
      return data;
    } catch {
      let assessments = 0, expenses = 0, leaveRequests = 0;
      try { const { data } = await backendApi.get<{ count: number }>('/principal/approvals/assessments/count', { params: { schoolId } }); assessments = data?.count || 0; } catch { /* */ }
      try { const { data } = await backendApi.get<{ count: number }>('/principal/approvals/expenses/count', { params: { schoolId, status: 'pending' } }); expenses = data?.count || 0; } catch { /* */ }
      try { const { data } = await backendApi.get<{ count: number }>('/principal/approvals/leave-requests/count', { params: { schoolId, status: 'pending' } }); leaveRequests = data?.count || 0; } catch { /* */ }
      return { assessments, expenses, leaveRequests };
    }
  },

  async getRecentCommunications(_tenantId: string, limit = 5): Promise<{ id: string; subject: string | null; channel: string | null; status: string | null; created_at: string; metadata: unknown }[]> {
    // tenant_id is derived server-side from the JWT. `sort` is not whitelisted by
    // the notifications DTO (forbidNonWhitelisted → 400), so only `limit` is sent.
    try { const { data } = await backendApi.get<{ id: string; subject: string | null; channel: string | null; status: string | null; created_at: string; metadata: unknown }[]>('/notifications', { params: { limit } }); return data || []; } catch { return []; }
  },

  async getUpcomingEvents(_schoolId: string, limit = 3): Promise<{ id: string; title: string; start_date: string; end_date: string; event_type: string | null }[]> {
    // Dedicated upcoming-events route (tenant-scoped from JWT). The generic
    // /calendar/events list rejects schoolId/fromDate/limit/sort (forbidNonWhitelisted → 400).
    try {
      const { data } = await backendApi.get<Array<{ id: string; title: string; startDate: string; endDate: string; type: string | null }>>('/calendar/events/upcoming', { params: { limit } });
      return (data || []).map((e) => ({ id: e.id, title: e.title, start_date: e.startDate, end_date: e.endDate, event_type: e.type }));
    } catch { return []; }
  },

  async getSystemAlerts(_tenantId: string): Promise<{ type: string; message: string; action?: string }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    try { const { data } = await backendApi.get<{ type: string; message: string; action?: string }[]>('/principal/system-alerts'); return data || []; } catch { return []; }
  },

  async getOverdueFees(_tenantId: string): Promise<{ count: number; total: number }> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    try { const { data } = await backendApi.get<{ count: number; total: number }>('/finance/overdue-fees'); return data || { count: 0, total: 0 }; } catch { return { count: 0, total: 0 }; }
  },

  async getCurrentTerm(_tenantId: string): Promise<{ id: string; name: string; start_date: string; end_date: string } | null> {
    // There is no `/academic/terms/current` route; `current` would be parsed as a
    // term :id (uuid) → 400. Fetch the tenant's terms (tenant-scoped from the JWT)
    // and pick the one flagged `is_current` (falling back to the date-spanning term).
    try {
      const { data } = await backendApi.get<{ id: string; name: string; start_date: string; end_date: string; is_current?: boolean }[]>('/academic/terms');
      const terms = data || [];
      const now = Date.now();
      const current =
        terms.find((t) => t.is_current) ??
        terms.find((t) => new Date(t.start_date).getTime() <= now && new Date(t.end_date).getTime() >= now) ??
        null;
      return current ? { id: current.id, name: current.name, start_date: current.start_date, end_date: current.end_date } : null;
    } catch { return null; }
  },

  async getTermAssessmentsForRelease(_tenantId: string, termId: string): Promise<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { id: string; name: string } | null }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    const { data } = await backendApi.get<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { id: string; name: string } | null }[]>('/grades/assessments', { params: { termId, sort: 'name:asc' } }); return data || [];
  },

  async getGradeStats(_tenantId: string, termId: string): Promise<{ assessment_id: string; entered_count: number }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    try { const { data } = await backendApi.get<{ assessment_id: string; entered_count: number }[]>('/grades/stats', { params: { termId } }); return data || []; } catch { return []; }
  },

  async getTotalActiveStudents(_tenantId: string): Promise<number> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    const { data } = await backendApi.get<{ count: number }>('/students/count', { params: { enrollment_status: 'active' } }); return data?.count || 0;
  },

  async publishAssessments(_tenantId: string, assessmentIds: string[]): Promise<void> {
    // tenant_id is derived server-side from the JWT. PublishAssessmentsDto whitelists
    // ONLY `assessmentIds`; sending `tenantId` trips forbidNonWhitelisted → 400.
    await backendApi.patch('/grades/assessments/publish', { assessmentIds });
  },
};

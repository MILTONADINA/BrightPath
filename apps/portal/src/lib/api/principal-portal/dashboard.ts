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

  async getRecentCommunications(tenantId: string, limit = 5): Promise<{ id: string; subject: string | null; channel: string | null; status: string | null; created_at: string; metadata: unknown }[]> {
    try { const { data } = await backendApi.get<{ id: string; subject: string | null; channel: string | null; status: string | null; created_at: string; metadata: unknown }[]>('/notifications', { params: { tenantId, limit, sort: 'created_at:desc' } }); return data || []; } catch { return []; }
  },

  async getUpcomingEvents(_schoolId: string, limit = 3): Promise<{ id: string; title: string; start_date: string; end_date: string; event_type: string | null }[]> {
    // Dedicated upcoming-events route (tenant-scoped from JWT). The generic
    // /calendar/events list rejects schoolId/fromDate/limit/sort (forbidNonWhitelisted → 400).
    try {
      const { data } = await backendApi.get<Array<{ id: string; title: string; startDate: string; endDate: string; type: string | null }>>('/calendar/events/upcoming', { params: { limit } });
      return (data || []).map((e) => ({ id: e.id, title: e.title, start_date: e.startDate, end_date: e.endDate, event_type: e.type }));
    } catch { return []; }
  },

  async getSystemAlerts(tenantId: string): Promise<{ type: string; message: string; action?: string }[]> {
    try { const { data } = await backendApi.get<{ type: string; message: string; action?: string }[]>('/principal/system-alerts', { params: { tenantId } }); return data || []; } catch { return []; }
  },

  async getOverdueFees(tenantId: string): Promise<{ count: number; total: number }> {
    try { const { data } = await backendApi.get<{ count: number; total: number }>('/finance/overdue-fees', { params: { tenantId } }); return data || { count: 0, total: 0 }; } catch { return { count: 0, total: 0 }; }
  },

  async getCurrentTerm(tenantId: string): Promise<{ id: string; name: string; start_date: string; end_date: string } | null> {
    const { data } = await backendApi.get<{ id: string; name: string; start_date: string; end_date: string } | null>('/academic/terms/current', { params: { tenantId } }); return data;
  },

  async getTermAssessmentsForRelease(tenantId: string, termId: string): Promise<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { id: string; name: string } | null }[]> {
    const { data } = await backendApi.get<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { id: string; name: string } | null }[]>('/grades/assessments', { params: { tenantId, termId, sort: 'name:asc' } }); return data || [];
  },

  async getGradeStats(tenantId: string, termId: string): Promise<{ assessment_id: string; entered_count: number }[]> {
    try { const { data } = await backendApi.get<{ assessment_id: string; entered_count: number }[]>('/grades/stats', { params: { tenantId, termId } }); return data || []; } catch { return []; }
  },

  async getTotalActiveStudents(tenantId: string): Promise<number> {
    const { data } = await backendApi.get<{ count: number }>('/students/count', { params: { tenantId, enrollment_status: 'active' } }); return data?.count || 0;
  },

  async publishAssessments(tenantId: string, assessmentIds: string[]): Promise<void> {
    await backendApi.patch('/grades/assessments/publish', { tenantId, assessmentIds });
  },
};

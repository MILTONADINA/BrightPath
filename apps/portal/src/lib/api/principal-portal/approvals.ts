/**
 * Principal Portal - Approvals & Broadcast Pages
 */

import { backendApi } from "../backendApi";
import { principalPortalService } from './dashboard';

// Extend the service with approvals and broadcast methods
Object.assign(principalPortalService, {
  async getPendingAssessments(tenantId: string): Promise<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { name: string } | null }[]> {
    const { data } = await backendApi.get<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { name: string } | null }[]>('/grades/assessments', { params: { tenantId, is_published: false, sort: 'created_at:desc' } }); return data || [];
  },

  async getPendingLeaveRequests(tenantId: string): Promise<{ id: string; start_date: string; end_date: string; leave_type: string; reason: string; status: string; created_at: string; staff?: { profiles?: { full_name: string } | null } | null }[]> {
    try { const { data } = await backendApi.get<{ id: string; start_date: string; end_date: string; leave_type: string; reason: string; status: string; created_at: string; staff?: { profiles?: { full_name: string } | null } | null }[]>('/staff/leave-requests', { params: { tenantId, status: 'pending', sort: 'created_at:desc' } }); return data || []; } catch { return []; }
  },

  async approveAssessment(tenantId: string, assessmentId: string): Promise<void> {
    await backendApi.patch(`/grades/assessments/${assessmentId}/publish`, { tenantId });
  },

  async approveLeaveRequest(tenantId: string, requestId: string, approverId: string): Promise<void> {
    await backendApi.patch(`/staff/leave-requests/${requestId}/approve`, { tenantId, approverId });
  },

  async denyLeaveRequest(tenantId: string, requestId: string, approverId: string): Promise<void> {
    await backendApi.patch(`/staff/leave-requests/${requestId}/deny`, { tenantId, approverId });
  },

  async getRecipientCounts(tenantId: string): Promise<{ staff: number; students: number; parents: number }> {
    try { const { data } = await backendApi.get<{ staff: number; students: number; parents: number }>('/principal/recipient-counts', { params: { tenantId } }); return data || { staff: 0, students: 0, parents: 0 }; } catch { return { staff: 0, students: 0, parents: 0 }; }
  },

  async getRecentAnnouncements(tenantId: string, limit = 10): Promise<{ id: string; title: string; content: string; target_audience: string; is_published: boolean; publish_at: string; created_at: string; priority: string | null }[]> {
    const { data } = await backendApi.get<{ id: string; title: string; content: string; target_audience: string; is_published: boolean; publish_at: string; created_at: string; priority: string | null }[]>('/communication/announcements', { params: { tenantId, limit, sort: 'created_at:desc' } }); return data || [];
  },

  async sendAnnouncement(tenantId: string, authorId: string, title: string, content: string, targetAudience: string): Promise<string> {
    const { data } = await backendApi.post<{ id: string }>('/communication/announcements', { tenantId, authorId, title: title.trim(), content: content.trim(), targetAudience, priority: "normal" }); return data.id;
  },
});

export { principalPortalService as principalPortalServiceExtended };

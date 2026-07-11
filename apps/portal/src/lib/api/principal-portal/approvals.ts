/**
 * Principal Portal - Approvals & Broadcast Pages
 */

import { backendApi } from "../backendApi";
import { principalPortalService } from './dashboard';

// Extend the service with approvals and broadcast methods
Object.assign(principalPortalService, {
  async getPendingAssessments(_tenantId: string): Promise<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { name: string } | null }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    // The bare GET /grades/assessments route silently ignores is_published/sort
    // (bare @Query params, not a DTO), so it would return published + unpublished
    // assessments. Use the purpose-built approval list at /grades/assessments/workflow
    // and filter to pending (not yet published) client-side. That route returns a
    // flat `term_name`; remap it to the `{ terms: { name } }` shape the page reads.
    const { data } = await backendApi.get<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; workflow_status?: string | null; term_name?: string | null }[]>('/grades/assessments/workflow');
    return (data || [])
      .filter((a) => a.is_published === false && (a.workflow_status ?? '').toLowerCase() !== 'released')
      .map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        max_marks: a.max_marks,
        due_date: a.due_date,
        is_published: a.is_published,
        created_at: a.created_at,
        terms: a.term_name ? { name: a.term_name } : null,
      }));
  },

  async getPendingLeaveRequests(_tenantId: string): Promise<{ id: string; start_date: string; end_date: string; leave_type: string; reason: string; status: string; created_at: string; staff?: { profiles?: { full_name: string } | null } | null }[]> {
    // Correct route is /staff/leave/requests (the bare /staff/leave-requests path
    // falls through to a :id route → 400). tenant_id is derived from the JWT.
    try { const { data } = await backendApi.get<{ id: string; start_date: string; end_date: string; leave_type: string; reason: string; status: string; created_at: string; staff?: { profiles?: { full_name: string } | null } | null }[]>('/staff/leave/requests', { params: { status: 'pending' } }); return data || []; } catch { return []; }
  },

  async approveAssessment(_tenantId: string, assessmentId: string): Promise<void> {
    await backendApi.post(`/grades/assessments/${assessmentId}/verify-hod`, { approved: true });
  },

  async approveLeaveRequest(_tenantId: string, requestId: string, _approverId: string): Promise<void> {
    // Canonical route is POST /staff/leave/requests/:id/approve — tenant &
    // approver are derived server-side from the JWT, not sent by the client.
    await backendApi.post(`/staff/leave/requests/${requestId}/approve`, {});
  },

  async denyLeaveRequest(_tenantId: string, requestId: string, _approverId: string, reason?: string): Promise<void> {
    // Canonical route is POST /staff/leave/requests/:id/reject (the backend
    // models a denial as a rejection). tenant & approver come from the JWT.
    // The reject DTO requires a non-empty reason, so fall back to a default
    // when the UI does not collect one.
    await backendApi.post(`/staff/leave/requests/${requestId}/reject`, {
      reason: reason?.trim() || 'Denied by approver',
    });
  },

  async getRecipientCounts(_tenantId: string): Promise<{ staff: number; students: number; parents: number }> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    try { const { data } = await backendApi.get<{ staff: number; students: number; parents: number }>('/principal/recipient-counts'); return data || { staff: 0, students: 0, parents: 0 }; } catch { return { staff: 0, students: 0, parents: 0 }; }
  },

  async getRecentAnnouncements(_tenantId: string, limit = 10): Promise<{ id: string; title: string; content: string; target_audience: string; is_published: boolean; publish_at: string; created_at: string; priority: string | null }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    // Only send params whitelisted by CommAnnouncementsQueryDto (type/target_audience/
    // classId/limit). `sort` lives on PaginationQueryDto, not this DTO, and with the
    // global forbidNonWhitelisted pipe sending it here 400s ('property sort should not
    // exist'). The service already orders by created_at desc, so ordering is unchanged.
    // The endpoint returns a paginated envelope `{ data, meta }`, not a bare array —
    // unwrap the inner `data` so the History tab isn't permanently empty.
    type AnnouncementItem = { id: string; title: string; content: string; target_audience: string; is_published: boolean; publish_at: string; created_at: string; priority: string | null };
    const { data } = await backendApi.get<AnnouncementItem[] | { data?: AnnouncementItem[] }>('/communication/announcements', { params: { limit } });
    return Array.isArray(data) ? data : (data?.data ?? []);
  },

  async sendAnnouncement(_tenantId: string, _authorId: string, title: string, content: string, targetAudience: string): Promise<string> {
    // tenant_id and created_by (author) are derived server-side from the JWT —
    // never sent by the client (forbidNonWhitelisted would 400). The
    // CommCreateAnnouncementDto whitelists snake_case `target_audience`.
    const { data } = await backendApi.post<{ id: string }>('/communication/announcements', { title: title.trim(), content: content.trim(), target_audience: targetAudience, priority: "normal" }); return data.id;
  },
});

export { principalPortalService as principalPortalServiceExtended };

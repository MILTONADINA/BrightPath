/**
 * Principal Portal - Approvals & Broadcast Pages
 */

import { backendApi } from "../backendApi";
import { principalPortalService } from './dashboard';

/** Leave decisions moved to the manager leave queue (feature 43). */
export const LEAVE_DECISION_MOVED =
  'Leave decisions are made in the manager leave queue (Work and leave > Leave queue).';

// Extend the service with approvals and broadcast methods
// Object.assign mutates the dashboard service and returns it typed with these methods.
const extended = Object.assign(principalPortalService, {
  async getPendingAssessments(_tenantId: string): Promise<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { name: string } | null }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    // This endpoint applies pending/unpublished predicates before its cap.
    const { data } = await backendApi.get<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { name: string } | null }[]>('/principal/approvals/assessments');
    return data || [];
  },

  async getPendingLeaveRequests(_tenantId: string): Promise<{ id: string; start_date: string; end_date: string; leave_type: string; reason: string; status: string; created_at: string; staff?: { profiles?: { full_name: string } | null } | null }[]> {
    // Propagate failures so the approvals page never presents them as an empty queue.
    const { data } = await backendApi.get<{ id: string; start_date: string; end_date: string; leave_type: string; reason: string; status: string; created_at: string; staff?: { profiles?: { full_name: string } | null } | null }[]>('/principal/approvals/leave-requests');
    return data || [];
  },

  async approveAssessment(_tenantId: string, assessmentId: string): Promise<void> {
    await backendApi.post(`/grades/assessments/${assessmentId}/verify-hod`, { approved: true });
  },

  // Feature 43 retired POST /staff/leave/requests/:id/approve, /reject and
  // /deny. A leave decision is now the single versioned /decisions operation
  // (expected_version + intent_id + reason) made from the manager leave queue
  // (/hr/work-leave/leave/queue). These refuse locally and call no route
  // until this screen is re-pointed (open question s43).
  async approveLeaveRequest(_tenantId: string, _requestId: string, _approverId: string): Promise<void> {
    throw new Error(LEAVE_DECISION_MOVED);
  },

  async denyLeaveRequest(_tenantId: string, _requestId: string, _approverId: string, _reason: string): Promise<void> {
    throw new Error(LEAVE_DECISION_MOVED);
  },

  async getRecipientCounts(_tenantId: string): Promise<{ staff: number; students: number; parents: number }> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    // INV-TRUTH-001: a failed count read must reject, never become three
    // authoritative-looking zero-recipient measurements.
    const { data } = await backendApi.get<{ staff: number; students: number; parents: number }>('/principal/recipient-counts');
    return data;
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

export { extended as principalPortalServiceExtended };

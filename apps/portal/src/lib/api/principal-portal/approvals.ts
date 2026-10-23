/**
 * Principal Portal - Approvals & Broadcast Pages
 */

import { backendApi } from "../backendApi";
import { fetchAllRows } from "../pagination";
import { intentBody } from "../leave-intent";
import { isLeaveFamilyAbsent } from "../leave-flag";
import { principalPortalService } from './dashboard';

// Extend the service with approvals and broadcast methods
Object.assign(principalPortalService, {
  async getPendingAssessments(_tenantId: string): Promise<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { name: string } | null }[]> {
    // tenant_id is derived server-side from the JWT — never sent by the client.
    // The endpoint returns {data, meta} keyset pages of at most 100 rows.
    return fetchAllRows<{ id: string; name: string; type: string; max_marks: number; due_date: string | null; is_published: boolean; created_at: string; terms?: { name: string } | null }>(
      (after) => backendApi.get('/principal/approvals/assessments', { params: { limit: 100, after } }),
      { resource: 'Assessments awaiting approval' },
    );
  },

  async getPendingLeaveRequests(_tenantId: string): Promise<{ id: string; start_date: string; end_date: string; leave_type: string; reason_category: string | null; status: string; version: number; created_at: string; staff?: { profiles?: { full_name: string } | null } | null }[]> {
    // Failures propagate so the page never presents them as an empty queue —
    // except 404, which is the leave family being switched off for the tenant:
    // that is an empty queue, and must not take the assessments queue down.
    try {
      return await fetchAllRows<{ id: string; start_date: string; end_date: string; leave_type: string; reason_category: string | null; status: string; version: number; created_at: string; staff?: { profiles?: { full_name: string } | null } | null }>(
        (after) => backendApi.get('/principal/approvals/leave-requests', { params: { limit: 100, after } }),
        { resource: 'Leave requests awaiting approval' },
      );
    } catch (error) {
      if (isLeaveFamilyAbsent(error)) return [];
      throw error;
    }
  },

  async approveAssessment(_tenantId: string, assessmentId: string): Promise<void> {
    await backendApi.post(`/grades/assessments/${assessmentId}/verify-hod`, { approved: true });
  },

  async approveLeaveRequest(_tenantId: string, requestId: string, _approverId: string, intentId: string | undefined, expectedVersion: number): Promise<void> {
    // POST /staff/leave/requests/:id/decisions carries the version the approver
    // reviewed, so a request changed since the page loaded answers 409 instead
    // of being approved blind. Tenant & approver come from the JWT.
    await backendApi.post(`/staff/leave/requests/${requestId}/decisions`, {
      decision: 'APPROVED',
      expected_version: expectedVersion,
      ...intentBody(intentId),
    });
  },

  async denyLeaveRequest(_tenantId: string, requestId: string, _approverId: string, reason: string, intentId: string | undefined, expectedVersion: number): Promise<void> {
    // A denial is the REJECTED decision; the reason is the approver's own.
    const normalizedReason = reason.trim();
    if (!normalizedReason) throw new Error('A denial reason is required');
    await backendApi.post(`/staff/leave/requests/${requestId}/decisions`, {
      decision: 'REJECTED',
      expected_version: expectedVersion,
      reason: normalizedReason,
      ...intentBody(intentId),
    });
  },

  async partiallyApproveLeaveRequest(_tenantId: string, requestId: string, _approverId: string, approvedDays: string, reason: string, intentId: string | undefined, expectedVersion: number): Promise<void> {
    // PARTIAL grants fewer days than asked for; the backend requires the days
    // (DAYS format, e.g. "2.00") and the approver's reason.
    const normalizedReason = reason.trim();
    if (!normalizedReason) throw new Error('A reason is required for a partial approval');
    await backendApi.post(`/staff/leave/requests/${requestId}/decisions`, {
      decision: 'PARTIAL',
      expected_version: expectedVersion,
      approved_days: approvedDays,
      reason: normalizedReason,
      ...intentBody(intentId),
    });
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

export { principalPortalService as principalPortalServiceExtended };

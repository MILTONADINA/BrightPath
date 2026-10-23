/**
 * Tests for lib/api/principal-portal.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import { AxiosError, AxiosHeaders } from 'axios';
import { principalPortalService } from '@/lib/api/principal-portal';

function httpError(status: number, code?: string): AxiosError {
  return new AxiosError('request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: code ? { error: { code } } : {},
  });
}

describe('api/principal-portal (principalPortalService)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: null });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- getPendingApprovals ----

  it('getPendingApprovals calls GET /principal/approvals/counts', async () => {
    mockGet.mockResolvedValue({
      data: { assessments: 2, expenses: 3, leaveRequests: 1 },
    });
    const result = await principalPortalService.getPendingApprovals('school1');
    expect(mockGet).toHaveBeenCalledWith('/principal/approvals/counts', {
      params: { schoolId: 'school1' },
    });
    expect(result.assessments).toBe(2);
    expect(result.expenses).toBe(3);
  });

  it('getPendingApprovals falls back to individual endpoints on error', async () => {
    mockGet
      .mockRejectedValueOnce(new Error('counts endpoint unavailable'))
      .mockResolvedValueOnce({ data: { count: 4 } }) // assessments/count
      .mockResolvedValueOnce({ data: { count: 1 } }) // expenses/count
      .mockResolvedValueOnce({ data: { count: 2 } }); // leave-requests/count

    const result = await principalPortalService.getPendingApprovals('school1');
    expect(result.assessments).toBe(4);
    expect(result.expenses).toBe(1);
    expect(result.leaveRequests).toBe(2);
  });

  it('getPendingApprovals counts zero leave when only the leave count answers 404', async () => {
    mockGet
      .mockRejectedValueOnce(new Error('counts endpoint unavailable'))
      .mockResolvedValueOnce({ data: { count: 4 } })
      .mockResolvedValueOnce({ data: { count: 1 } })
      .mockRejectedValueOnce(httpError(404, 'RELEASE.OPERATION.DISABLED'));

    const result = await principalPortalService.getPendingApprovals('school1');
    expect(result).toEqual({ assessments: 4, expenses: 1, leaveRequests: 0 });
  });

  it('getPendingApprovals rejects when any fallback cannot verify its count', async () => {
    mockGet.mockRejectedValue(new Error('all endpoints down'));
    await expect(principalPortalService.getPendingApprovals('school1')).rejects.toThrow(
      'all endpoints down'
    );
    expect(mockGet).toHaveBeenCalledTimes(4);
  });

  // ---- getRecentCommunications ----

  it('getRecentCommunications calls GET /notifications with limit only (no tenantId/sort)', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'n1',
          subject: 'Fee Notice',
          channel: 'email',
          status: 'sent',
          created_at: '2026-01-10',
          metadata: null,
        },
      ],
    });
    const result = await principalPortalService.getRecentCommunications('tenant1');
    expect(mockGet).toHaveBeenCalledWith('/notifications', {
      params: { limit: 5 },
    });
    expect(result[0].subject).toBe('Fee Notice');
  });

  it('getRecentCommunications propagates request errors', async () => {
    mockGet.mockRejectedValue(new Error('network error'));
    await expect(principalPortalService.getRecentCommunications('tenant1')).rejects.toThrow(
      'network error'
    );
  });

  it('getRecentCommunications preserves a successful empty response', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await expect(principalPortalService.getRecentCommunications('tenant1')).resolves.toEqual([]);
  });

  // ---- getUpcomingEvents ----

  it('getUpcomingEvents calls GET /calendar/events/upcoming and maps the camelCase shape', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'ev1',
          title: 'Open Day',
          startDate: '2026-04-15',
          endDate: '2026-04-15',
          type: 'school',
        },
      ],
    });
    const result = await principalPortalService.getUpcomingEvents('school1');
    expect(mockGet).toHaveBeenCalledWith(
      '/calendar/events/upcoming',
      expect.objectContaining({
        params: expect.objectContaining({ limit: 3 }),
      })
    );
    expect(result[0].title).toBe('Open Day');
    expect(result[0].start_date).toBe('2026-04-15');
    expect(result[0].event_type).toBe('school');
  });

  it('getUpcomingEvents propagates request errors', async () => {
    mockGet.mockRejectedValue(new Error('unavailable'));
    await expect(principalPortalService.getUpcomingEvents('school1')).rejects.toThrow(
      'unavailable'
    );
  });

  it('getUpcomingEvents preserves a successful empty response', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await expect(principalPortalService.getUpcomingEvents('school1')).resolves.toEqual([]);
  });

  // ---- getSystemAlerts ----

  it('getSystemAlerts calls GET /principal/system-alerts (no tenantId)', async () => {
    mockGet.mockResolvedValue({
      data: [{ type: 'warning', message: 'Low storage', action: '/settings' }],
    });
    const result = await principalPortalService.getSystemAlerts('tenant1');
    expect(mockGet).toHaveBeenCalledWith('/principal/system-alerts');
    expect(result[0].type).toBe('warning');
  });

  it('getSystemAlerts propagates request errors', async () => {
    mockGet.mockRejectedValue(new Error('network'));
    await expect(principalPortalService.getSystemAlerts('tenant1')).rejects.toThrow('network');
  });

  it('getSystemAlerts preserves a verified no-alert response', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await expect(principalPortalService.getSystemAlerts('tenant1')).resolves.toEqual([]);
  });

  // ---- getOverdueFees ----

  it('getOverdueFees calls GET /finance/overdue-fees (no tenantId)', async () => {
    mockGet.mockResolvedValue({
      data: { count: 10, total: '25000.00', currency: 'KES' },
    });
    const result = await principalPortalService.getOverdueFees('tenant1');
    expect(mockGet).toHaveBeenCalledWith('/finance/overdue-fees');
    expect(result.count).toBe(10);
    expect(result.total).toBe('25000.00');
    expect(result.currency).toBe('KES');
  });

  it('getOverdueFees propagates request errors', async () => {
    mockGet.mockRejectedValue(new Error('timeout'));
    await expect(principalPortalService.getOverdueFees('tenant1')).rejects.toThrow('timeout');
  });

  it('getOverdueFees preserves a verified zero result', async () => {
    mockGet.mockResolvedValue({
      data: { count: 0, total: '0.00', currency: 'KES' },
    });
    await expect(principalPortalService.getOverdueFees('tenant1')).resolves.toEqual({
      count: 0,
      total: '0.00',
      currency: 'KES',
    });
  });

  // ---- getCurrentTerm ----

  it('getCurrentTerm calls GET /academic/terms and picks the is_current term', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'term0',
          name: 'Term 0',
          start_date: '2025-09-01',
          end_date: '2025-12-20',
          is_current: false,
        },
        {
          id: 'term1',
          name: 'Term 1',
          start_date: '2026-01-10',
          end_date: '2026-04-05',
          is_current: true,
        },
      ],
    });
    const result = await principalPortalService.getCurrentTerm('tenant1', '2026-02-01');
    expect(mockGet).toHaveBeenCalledWith('/academic/terms');
    expect(result?.id).toBe('term1');
    expect(result?.name).toBe('Term 1');
  });

  it('getCurrentTerm returns null when no term is current and none span today', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'term0',
          name: 'Term 0',
          start_date: '2025-09-01',
          end_date: '2025-12-20',
          is_current: false,
        },
      ],
    });
    const result = await principalPortalService.getCurrentTerm('tenant1', '2026-08-21');
    expect(result).toBeNull();
  });

  it('getCurrentTerm includes the tenant day at both @db.Date term boundaries', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'term1',
          name: 'Future Term',
          start_date: '2031-01-01T00:00:00.000Z',
          end_date: '2031-01-01T00:00:00.000Z',
          is_current: false,
        },
      ],
    });

    const result = await principalPortalService.getCurrentTerm('tenant1', '2031-01-01');

    expect(result?.id).toBe('term1');
  });

  it('INV-TRUTH-001: getCurrentTerm propagates an error instead of reporting no current term', async () => {
    mockGet.mockRejectedValue(new Error('boom'));
    await expect(principalPortalService.getCurrentTerm('tenant1', '2026-08-21')).rejects.toThrow(
      'boom'
    );
  });

  it('INV-TRUTH-001: getGradeStats propagates an error instead of returning no entered grades', async () => {
    mockGet.mockRejectedValue(new Error('grade stats unavailable'));
    await expect(principalPortalService.getGradeStats('tenant1', 'term1')).rejects.toThrow(
      'grade stats unavailable'
    );
  });

  // ---- getTotalActiveStudents ----

  it('getTotalActiveStudents returns count from /students/count (no tenantId)', async () => {
    mockGet.mockResolvedValue({ data: { count: 450 } });
    const result = await principalPortalService.getTotalActiveStudents('tenant1');
    expect(mockGet).toHaveBeenCalledWith('/students/count', {
      params: { enrollment_status: 'active' },
    });
    expect(result).toBe(450);
  });

  it('getTotalActiveStudents returns 0 when data is missing count', async () => {
    mockGet.mockResolvedValue({ data: {} });
    const result = await principalPortalService.getTotalActiveStudents('tenant1');
    expect(result).toBe(0);
  });

  it('getTotalActiveStudents propagates request errors', async () => {
    mockGet.mockRejectedValue(new Error('student count unavailable'));
    await expect(principalPortalService.getTotalActiveStudents('tenant1')).rejects.toThrow(
      'student count unavailable'
    );
  });

  it('INV-TRUTH-001: getRecipientCounts propagates an error instead of returning three zeros', async () => {
    mockGet.mockRejectedValue(new Error('recipient counts unavailable'));
    await expect(principalPortalService.getRecipientCounts('tenant1')).rejects.toThrow(
      'recipient counts unavailable'
    );
  });

  it('getRecipientCounts preserves a genuine successful zero count', async () => {
    mockGet.mockResolvedValue({ data: { staff: 0, students: 0, parents: 0 } });
    await expect(principalPortalService.getRecipientCounts('tenant1')).resolves.toEqual({
      staff: 0,
      students: 0,
      parents: 0,
    });
  });

  // ---- publishAssessments ----

  it('publishAssessments patches /grades/assessments/publish with assessmentIds only', async () => {
    // PublishAssessmentsDto whitelists ONLY `assessmentIds`; tenant is derived
    // from the JWT. Sending `tenantId` in the body trips forbidNonWhitelisted → 400.
    await principalPortalService.publishAssessments('tenant1', ['a1', 'a2']);
    expect(mockPatch).toHaveBeenCalledWith('/grades/assessments/publish', {
      assessmentIds: ['a1', 'a2'],
    });
  });

  // ---- getPendingAssessments ----

  it('getPendingAssessments fetches the server-filtered principal approval list', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });
    await principalPortalService.getPendingAssessments('tenant1');
    expect(mockGet).toHaveBeenCalledWith('/principal/approvals/assessments', {
      params: { limit: 100, after: undefined },
    });
  });

  it('getPendingAssessments preserves the canonical pending-assessment shape', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'a1',
            name: 'Midterm',
            type: 'exam',
            max_marks: 100,
            due_date: null,
            is_published: false,
            created_at: '2026-01-01',
            terms: { name: 'Term 1' },
          },
        ],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const result = await principalPortalService.getPendingAssessments('tenant1');
    expect(result[0].terms).toEqual({ name: 'Term 1' });
  });

  it('getPendingAssessments returns [] for an empty page', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });
    const result = await principalPortalService.getPendingAssessments('tenant1');
    expect(result).toEqual([]);
  });

  it('getPendingAssessments rejects a response that is not a page instead of showing an empty queue', async () => {
    mockGet.mockResolvedValue({ data: null });
    await expect(principalPortalService.getPendingAssessments('tenant1')).rejects.toThrow(
      'omitted its row array'
    );
  });

  // ---- getPendingLeaveRequests ----

  it('getPendingLeaveRequests uses the principal approval endpoint', async () => {
    mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } } });
    await principalPortalService.getPendingLeaveRequests('tenant1');
    expect(mockGet).toHaveBeenCalledWith('/principal/approvals/leave-requests', {
      params: { limit: 100, after: undefined },
    });
  });

  it('getPendingLeaveRequests propagates request failures', async () => {
    mockGet.mockRejectedValue(new Error('leave queue unavailable'));
    await expect(principalPortalService.getPendingLeaveRequests('tenant1')).rejects.toThrow(
      'leave queue unavailable'
    );
  });

  it('getPendingLeaveRequests treats a 404 (leave family off for the tenant) as an empty queue', async () => {
    mockGet.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    await expect(principalPortalService.getPendingLeaveRequests('tenant1')).resolves.toEqual([]);
  });

  it('getPendingLeaveRequests does not read an unrelated 404 as "leave is off"', async () => {
    mockGet.mockRejectedValue(httpError(404));
    await expect(principalPortalService.getPendingLeaveRequests('tenant1')).rejects.toThrow('request failed');
    mockGet.mockRejectedValue(httpError(404, 'NOT_FOUND'));
    await expect(principalPortalService.getPendingLeaveRequests('tenant1')).rejects.toThrow('request failed');
  });

  it('getPendingLeaveRequests still propagates a non-404 HTTP failure', async () => {
    mockGet.mockRejectedValue(httpError(500));
    await expect(principalPortalService.getPendingLeaveRequests('tenant1')).rejects.toThrow('request failed');
  });

  // ---- approveAssessment ----

  it('approveAssessment posts /grades/assessments/:id/verify-hod', async () => {
    // Approval maps to the HOD verification route; tenant is derived from the JWT.
    await principalPortalService.approveAssessment('tenant1', 'a1');
    expect(mockPost).toHaveBeenCalledWith('/grades/assessments/a1/verify-hod', {
      approved: true,
    });
  });

  // ---- approveLeaveRequest ----

  it('approveLeaveRequest posts the reviewed version to /staff/leave/requests/:id/decisions', async () => {
    // tenant & approver are derived server-side from the JWT, not sent by the client.
    await principalPortalService.approveLeaveRequest('tenant1', 'lr1', 'approver1', 'intent-1', 4);
    expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
      decision: 'APPROVED',
      expected_version: 4,
      intent_id: 'intent-1',
    });
  });

  // ---- denyLeaveRequest ----

  it('denyLeaveRequest posts a REJECTED decision with the reviewed version and a reason', async () => {
    // The reason is collected from the approver rather than fabricated.
    await principalPortalService.denyLeaveRequest(
      'tenant1',
      'lr1',
      'approver1',
      '  Staffing coverage is unavailable  ',
      'intent-2',
      7
    );
    expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
      decision: 'REJECTED',
      expected_version: 7,
      reason: 'Staffing coverage is unavailable',
      intent_id: 'intent-2',
    });
  });

  it('partiallyApproveLeaveRequest posts PARTIAL with approved_days, version and a trimmed reason', async () => {
    await principalPortalService.partiallyApproveLeaveRequest('tenant1', 'lr1', 'approver1', '2.5', '  Cover only for two days  ', 'intent-3', 8);
    expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
      decision: 'PARTIAL',
      expected_version: 8,
      approved_days: '2.5',
      reason: 'Cover only for two days',
      intent_id: 'intent-3',
    });
  });

  it('partiallyApproveLeaveRequest refuses a blank reason', async () => {
    await expect(
      principalPortalService.partiallyApproveLeaveRequest('tenant1', 'lr1', 'approver1', '2', '  ', undefined, 1)
    ).rejects.toThrow('A reason is required for a partial approval');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('never reaches the deprecated one-click /approve and /reject aliases', async () => {
    await principalPortalService.approveLeaveRequest('tenant1', 'lr1', 'approver1', undefined, 1);
    await principalPortalService.denyLeaveRequest('tenant1', 'lr1', 'approver1', 'No cover', undefined, 1);
    const urls = mockPost.mock.calls.map((c) => String(c[0]));
    expect(urls).toEqual([
      '/staff/leave/requests/lr1/decisions',
      '/staff/leave/requests/lr1/decisions',
    ]);
  });

  it('denyLeaveRequest refuses to fabricate a missing reason', async () => {
    await expect(
      principalPortalService.denyLeaveRequest('tenant1', 'lr1', 'approver1', '   ', undefined, 1)
    ).rejects.toThrow('A denial reason is required');
    expect(mockPost).not.toHaveBeenCalled();
  });

  // ---- getRecentAnnouncements ----

  it('getRecentAnnouncements calls GET /communication/announcements with limit only (no sort)', async () => {
    // `sort` lives on PaginationQueryDto, not CommAnnouncementsQueryDto; sending
    // it under forbidNonWhitelisted 400s ('property sort should not exist'). The
    // service already orders by created_at desc, so only `limit` is whitelisted.
    // The endpoint returns a paginated envelope `{ data, meta }`, not a bare array —
    // mock the real shape so the unwrap path is exercised (a bare array would let a
    // regression that drops the envelope pass silently).
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'ann1',
            title: 'Term Break',
            content: 'Break',
            target_audience: 'all',
            is_published: true,
            publish_at: '2026-01-10',
            created_at: '2026-01-10',
            priority: 'normal',
          },
        ],
        meta: { total: 1, page: 1, limit: 10, hasMore: false },
      },
    });
    const result = await principalPortalService.getRecentAnnouncements('tenant1', 10);
    expect(mockGet).toHaveBeenCalledWith('/communication/announcements', {
      params: { limit: 10 },
    });
    const passedParams = mockGet.mock.calls[0][1].params;
    expect(passedParams).not.toHaveProperty('sort');
    expect(result[0].title).toBe('Term Break');
  });

  it('getRecentAnnouncements returns empty array when the endpoint yields no data', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await principalPortalService.getRecentAnnouncements('tenant1');
    expect(result).toEqual([]);
  });

  // ---- sendAnnouncement ----

  it('sendAnnouncement posts to /communication/announcements and returns new id', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ann1' } });
    const result = await principalPortalService.sendAnnouncement(
      'tenant1',
      'author1',
      '  Fee Reminder  ',
      '  Please pay your fees by Friday  ',
      'parents'
    );
    // tenant_id and created_by are derived server-side from the JWT and must
    // NOT be in the body — under forbidNonWhitelisted any unknown property 400s.
    // The DTO whitelists snake_case `target_audience`, not camelCase.
    expect(mockPost).toHaveBeenCalledWith('/communication/announcements', {
      title: 'Fee Reminder',
      content: 'Please pay your fees by Friday',
      target_audience: 'parents',
      priority: 'normal',
    });
    expect(result).toBe('ann1');
  });
});

/**
 * Tests for lib/api/principal.ts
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

import {
  fetchPendingApprovals,
  fetchRecentCommunications,
  fetchUpcomingEvents,
  fetchSystemAlerts,
  fetchOverdueFees,
  fetchCurrentTermForRelease,
  fetchTermAssessments,
  fetchGradeStats,
  fetchTotalActiveStudents,
  publishAssessments,
  fetchPendingAssessmentsForApproval,
  fetchPendingLeaveRequests,
  approveAssessment,
  approveLeaveRequest,
  denyLeaveRequest,
} from '@/lib/api/principal';

describe('api/principal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- fetchPendingApprovals ----

  it('fetchPendingApprovals calls GET /principal/approvals/counts', async () => {
    mockGet.mockResolvedValue({
      data: { assessments: 3, expenses: 1, leaveRequests: 2 },
    });
    const result = await fetchPendingApprovals();
    expect(mockGet).toHaveBeenCalledWith('/principal/approvals/counts');
    expect(result.assessments).toBe(3);
    expect(result.leaveRequests).toBe(2);
  });

  // ---- fetchRecentCommunications ----

  it('fetchRecentCommunications calls GET /principal/recent-communications', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'c1',
          subject: 'Fee Reminder',
          channel: 'email',
          status: 'sent',
          created_at: '2026-01-10',
          metadata: {},
        },
      ],
    });
    const result = await fetchRecentCommunications();
    expect(mockGet).toHaveBeenCalledWith('/principal/recent-communications');
    expect(result[0].subject).toBe('Fee Reminder');
  });

  // ---- fetchUpcomingEvents ----

  it('fetchUpcomingEvents calls GET /calendar/events/upcoming', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'ev1',
          title: 'Sports Day',
          start_date: '2026-02-01',
          end_date: '2026-02-01',
          event_type: 'sports',
        },
      ],
    });
    const result = await fetchUpcomingEvents();
    expect(mockGet).toHaveBeenCalledWith('/calendar/events/upcoming');
    expect(result[0].title).toBe('Sports Day');
  });

  // ---- fetchSystemAlerts ----

  it('fetchSystemAlerts calls GET /principal/system-alerts', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          type: 'warning',
          message: 'SMS integration not configured',
          action: '/settings/integrations',
        },
      ],
    });
    const result = await fetchSystemAlerts();
    expect(mockGet).toHaveBeenCalledWith('/principal/system-alerts');
    expect(result[0].type).toBe('warning');
  });

  // ---- fetchOverdueFees ----

  it('fetchOverdueFees calls GET /finance/overdue-fees and returns count and total', async () => {
    mockGet.mockResolvedValue({
      data: { count: 15, total: '45000.00', currency: 'KES' },
    });
    const result = await fetchOverdueFees();
    expect(mockGet).toHaveBeenCalledWith('/finance/overdue-fees');
    expect(result.count).toBe(15);
    expect(result.total).toBe('45000.00');
    expect(result.currency).toBe('KES');
  });

  // ---- fetchCurrentTermForRelease ----

  it('fetchCurrentTermForRelease calls GET /principal/grade-release/current-term', async () => {
    mockGet.mockResolvedValue({
      data: {
        id: 'term1',
        name: 'Term 1 2026',
        start_date: '2026-01-10',
        end_date: '2026-04-05',
      },
    });
    const result = await fetchCurrentTermForRelease();
    expect(mockGet).toHaveBeenCalledWith('/principal/grade-release/current-term');
    expect(result?.name).toBe('Term 1 2026');
  });

  it('fetchCurrentTermForRelease returns null when no active term', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchCurrentTermForRelease();
    expect(result).toBeNull();
  });

  // ---- fetchTermAssessments ----

  it('fetchTermAssessments calls GET /principal/grade-release/terms/:termId/assessments', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'a1',
          name: 'Mid-term Exam',
          type: 'exam',
          max_marks: 100,
          due_date: null,
          is_published: false,
        },
      ],
    });
    const result = await fetchTermAssessments('t1', 'term1');
    expect(mockGet).toHaveBeenCalledWith('/principal/grade-release/terms/term1/assessments');
    expect(result[0].name).toBe('Mid-term Exam');
  });

  // ---- fetchGradeStats ----

  it('fetchGradeStats calls GET /principal/grade-release/terms/:termId/grade-stats', async () => {
    mockGet.mockResolvedValue({
      data: [
        { assessment_id: 'a1', entered_count: 45 },
        { assessment_id: 'a2', entered_count: 32 },
      ],
    });
    const result = await fetchGradeStats('t1', 'term1');
    expect(mockGet).toHaveBeenCalledWith('/principal/grade-release/terms/term1/grade-stats');
    expect(result).toHaveLength(2);
    expect(result[0].entered_count).toBe(45);
  });

  // ---- fetchTotalActiveStudents ----

  it('fetchTotalActiveStudents calls GET /principal/students/active-count and returns number', async () => {
    mockGet.mockResolvedValue({ data: { count: 320 } });
    const result = await fetchTotalActiveStudents();
    expect(mockGet).toHaveBeenCalledWith('/principal/students/active-count');
    expect(result).toBe(320);
  });

  // ---- publishAssessments ----

  it('publishAssessments patches /grades/assessments/publish with assessmentIds', async () => {
    // Realigned to the canonical grades workflow route (PATCH
    // /grades/assessments/publish); tenant is derived from the JWT.
    await publishAssessments('t1', ['a1', 'a2', 'a3']);
    expect(mockPatch).toHaveBeenCalledWith('/grades/assessments/publish', {
      assessmentIds: ['a1', 'a2', 'a3'],
    });
  });

  // ---- fetchPendingAssessmentsForApproval ----

  it('fetchPendingAssessmentsForApproval calls GET /principal/approvals/assessments', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'a1',
            name: 'Quiz 1',
            type: 'quiz',
            max_marks: 20,
            due_date: null,
            is_published: false,
            created_at: '2026-01-05',
          },
        ],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const result = await fetchPendingAssessmentsForApproval();
    expect(mockGet).toHaveBeenCalledWith('/principal/approvals/assessments', {
      params: { limit: 100, after: undefined },
    });
    expect(result[0].name).toBe('Quiz 1');
  });

  // ---- fetchPendingLeaveRequests ----

  it('fetchPendingLeaveRequests calls GET /principal/approvals/leave-requests', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'lr1',
            start_date: '2026-01-20',
            end_date: '2026-01-22',
            leave_type: 'sick',
            reason_category: 'HEALTH',
            status: 'pending',
            created_at: '2026-01-18',
          },
        ],
        meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      },
    });
    const result = await fetchPendingLeaveRequests();
    expect(mockGet).toHaveBeenCalledWith('/principal/approvals/leave-requests', {
      params: { limit: 100, after: undefined },
    });
    expect(result[0].reason_category).toBe('HEALTH');
    expect(result[0].leave_type).toBe('sick');
    expect(result[0].status).toBe('pending');
  });

  // ---- approveAssessment ----

  it('approveAssessment posts to /grades/assessments/:id/verify-hod', async () => {
    // Approval maps to the HOD verification route on the grades module.
    await approveAssessment('a1');
    expect(mockPost).toHaveBeenCalledWith('/grades/assessments/a1/verify-hod', {
      approved: true,
    });
  });

  // ---- approveLeaveRequest ----

  it('approveLeaveRequest posts the reviewed version to /staff/leave/requests/:id/decisions', async () => {
    await approveLeaveRequest('lr1', undefined, undefined, 'intent-1', 4);
    expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
      decision: 'APPROVED',
      expected_version: 4,
      intent_id: 'intent-1',
    });
  });

  // ---- denyLeaveRequest ----

  it('denyLeaveRequest posts REJECTED with version and reason to /decisions', async () => {
    await denyLeaveRequest('lr1', undefined, undefined, '  No cover  ', 'intent-2', 5);
    expect(mockPost).toHaveBeenCalledWith('/staff/leave/requests/lr1/decisions', {
      decision: 'REJECTED',
      expected_version: 5,
      reason: 'No cover',
      intent_id: 'intent-2',
    });
  });

  it('denyLeaveRequest refuses a blank reason without calling the API', async () => {
    await expect(denyLeaveRequest('lr1', undefined, undefined, '   ', 'i', 5)).rejects.toThrow('A denial reason is required');
    expect(mockPost).not.toHaveBeenCalled();
  });
});

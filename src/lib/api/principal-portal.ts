/**
 * Principal Portal Service Layer
 * Abstracts backend API calls for principal-facing pages
 */

import { backendApi } from "./backendApi";

export const principalPortalService = {
  /**
   * Get pending approvals count (assessments, expenses, leave requests)
   */
  async getPendingApprovals(schoolId: string): Promise<{
    assessments: number;
    expenses: number;
    leaveRequests: number;
  }> {
    try {
      const { data } = await backendApi.get<{
        assessments: number;
        expenses: number;
        leaveRequests: number;
      }>(`/principal/approvals/counts`, {
        params: { schoolId },
      });
      return data;
    } catch {
      // Fallback: try individual endpoints
      let assessments = 0;
      let expenses = 0;
      let leaveRequests = 0;

      try {
        const { data } = await backendApi.get<{ count: number }>(
          '/principal/approvals/assessments/count',
          { params: { schoolId } }
        );
        assessments = data?.count || 0;
      } catch {
        // endpoint not available
      }

      try {
        const { data } = await backendApi.get<{ count: number }>(
          '/principal/approvals/expenses/count',
          { params: { schoolId, status: 'pending' } }
        );
        expenses = data?.count || 0;
      } catch {
        // endpoint not available
      }

      try {
        const { data } = await backendApi.get<{ count: number }>(
          '/principal/approvals/leave-requests/count',
          { params: { schoolId, status: 'pending' } }
        );
        leaveRequests = data?.count || 0;
      } catch {
        // endpoint not available
      }

      return { assessments, expenses, leaveRequests };
    }
  },

  /**
   * Get recent communications/notifications
   */
  async getRecentCommunications(tenantId: string, limit = 5): Promise<{
    id: string;
    subject: string | null;
    channel: string | null;
    status: string | null;
    created_at: string;
    metadata: unknown;
  }[]> {
    try {
      const { data } = await backendApi.get<{
        id: string;
        subject: string | null;
        channel: string | null;
        status: string | null;
        created_at: string;
        metadata: unknown;
      }[]>('/notifications', {
        params: { tenantId, limit, sort: 'created_at:desc' },
      });
      return data || [];
    } catch {
      return [];
    }
  },

  /**
   * Get upcoming calendar events
   */
  async getUpcomingEvents(schoolId: string, limit = 3): Promise<{
    id: string;
    title: string;
    start_date: string;
    end_date: string;
    event_type: string | null;
  }[]> {
    try {
      const today = new Date().toISOString().split("T")[0];
      const { data } = await backendApi.get<{
        id: string;
        title: string;
        start_date: string;
        end_date: string;
        event_type: string | null;
      }[]>('/calendar/events', {
        params: { schoolId, fromDate: today, limit, sort: 'start_date:asc' },
      });
      return data || [];
    } catch {
      return [];
    }
  },

  /**
   * Get system alerts (integration status)
   */
  async getSystemAlerts(tenantId: string): Promise<{
    type: string;
    message: string;
    action?: string;
  }[]> {
    try {
      const { data } = await backendApi.get<{
        type: string;
        message: string;
        action?: string;
      }[]>('/principal/system-alerts', {
        params: { tenantId },
      });
      return data || [];
    } catch {
      // TODO: Create backend endpoint for /principal/system-alerts
      return [];
    }
  },

  /**
   * Get overdue fees summary
   */
  async getOverdueFees(tenantId: string): Promise<{ count: number; total: number }> {
    try {
      const { data } = await backendApi.get<{ count: number; total: number }>(
        '/finance/overdue-fees',
        { params: { tenantId } }
      );
      return data || { count: 0, total: 0 };
    } catch {
      return { count: 0, total: 0 };
    }
  },

  /**
   * Get current term details
   */
  async getCurrentTerm(tenantId: string): Promise<{
    id: string;
    name: string;
    start_date: string;
    end_date: string;
  } | null> {
    const { data } = await backendApi.get<{
      id: string;
      name: string;
      start_date: string;
      end_date: string;
    } | null>('/academic/terms/current', {
      params: { tenantId },
    });
    return data;
  },

  /**
   * Get assessments for term (for grade release)
   */
  async getTermAssessmentsForRelease(tenantId: string, termId: string): Promise<{
    id: string;
    name: string;
    type: string;
    max_marks: number;
    due_date: string | null;
    is_published: boolean;
    created_at: string;
    terms?: { id: string; name: string } | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      name: string;
      type: string;
      max_marks: number;
      due_date: string | null;
      is_published: boolean;
      created_at: string;
      terms?: { id: string; name: string } | null;
    }[]>('/grades/assessments', {
      params: { tenantId, termId, sort: 'name:asc' },
    });
    return data || [];
  },

  /**
   * Get grade stats per assessment
   */
  async getGradeStats(tenantId: string, termId: string): Promise<{
    assessment_id: string;
    entered_count: number;
  }[]> {
    try {
      const { data } = await backendApi.get<{
        assessment_id: string;
        entered_count: number;
      }[]>('/grades/stats', {
        params: { tenantId, termId },
      });
      return data || [];
    } catch {
      // TODO: Create backend endpoint for /grades/stats
      return [];
    }
  },

  /**
   * Get total active students count
   */
  async getTotalActiveStudents(tenantId: string): Promise<number> {
    const { data } = await backendApi.get<{ count: number }>(
      '/students/count',
      { params: { tenantId, enrollment_status: 'active' } }
    );
    return data?.count || 0;
  },

  /**
   * Bulk publish assessments
   */
  async publishAssessments(tenantId: string, assessmentIds: string[]): Promise<void> {
    await backendApi.patch('/grades/assessments/publish', {
      tenantId,
      assessmentIds,
    });
  },

  // === Approvals Page Functions ===

  /**
   * Get pending assessments for approval
   */
  async getPendingAssessments(tenantId: string): Promise<{
    id: string;
    name: string;
    type: string;
    max_marks: number;
    due_date: string | null;
    is_published: boolean;
    created_at: string;
    terms?: { name: string } | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      name: string;
      type: string;
      max_marks: number;
      due_date: string | null;
      is_published: boolean;
      created_at: string;
      terms?: { name: string } | null;
    }[]>('/grades/assessments', {
      params: { tenantId, is_published: false, sort: 'created_at:desc' },
    });
    return data || [];
  },

  /**
   * Get pending leave requests
   */
  async getPendingLeaveRequests(tenantId: string): Promise<{
    id: string;
    start_date: string;
    end_date: string;
    leave_type: string;
    reason: string;
    status: string;
    created_at: string;
    staff?: { profiles?: { full_name: string } | null } | null;
  }[]> {
    try {
      const { data } = await backendApi.get<{
        id: string;
        start_date: string;
        end_date: string;
        leave_type: string;
        reason: string;
        status: string;
        created_at: string;
        staff?: { profiles?: { full_name: string } | null } | null;
      }[]>('/staff/leave-requests', {
        params: { tenantId, status: 'pending', sort: 'created_at:desc' },
      });
      return data || [];
    } catch {
      return [];
    }
  },

  /**
   * Approve/publish single assessment
   */
  async approveAssessment(tenantId: string, assessmentId: string): Promise<void> {
    await backendApi.patch(`/grades/assessments/${assessmentId}/publish`, {
      tenantId,
    });
  },

  /**
   * Approve leave request
   */
  async approveLeaveRequest(tenantId: string, requestId: string, approverId: string): Promise<void> {
    await backendApi.patch(`/staff/leave-requests/${requestId}/approve`, {
      tenantId,
      approverId,
    });
  },

  /**
   * Deny leave request
   */
  async denyLeaveRequest(tenantId: string, requestId: string, approverId: string): Promise<void> {
    await backendApi.patch(`/staff/leave-requests/${requestId}/deny`, {
      tenantId,
      approverId,
    });
  },

  // === Broadcast Page Functions ===

  /**
   * Get recipient counts for broadcasts
   */
  async getRecipientCounts(tenantId: string): Promise<{
    staff: number;
    students: number;
    parents: number;
  }> {
    try {
      const { data } = await backendApi.get<{
        staff: number;
        students: number;
        parents: number;
      }>('/principal/recipient-counts', {
        params: { tenantId },
      });
      return data || { staff: 0, students: 0, parents: 0 };
    } catch {
      // TODO: Create backend endpoint for /principal/recipient-counts
      return { staff: 0, students: 0, parents: 0 };
    }
  },

  /**
   * Get recent announcements
   */
  async getRecentAnnouncements(tenantId: string, limit = 10): Promise<{
    id: string;
    title: string;
    content: string;
    target_audience: string;
    is_published: boolean;
    publish_at: string;
    created_at: string;
    priority: string | null;
  }[]> {
    const { data } = await backendApi.get<{
      id: string;
      title: string;
      content: string;
      target_audience: string;
      is_published: boolean;
      publish_at: string;
      created_at: string;
      priority: string | null;
    }[]>('/communication/announcements', {
      params: { tenantId, limit, sort: 'created_at:desc' },
    });
    return data || [];
  },

  /**
   * Send an announcement
   */
  async sendAnnouncement(
    tenantId: string,
    authorId: string,
    title: string,
    content: string,
    targetAudience: string
  ): Promise<string> {
    const { data } = await backendApi.post<{ id: string }>('/communication/announcements', {
      tenantId,
      authorId,
      title: title.trim(),
      content: content.trim(),
      targetAudience,
      priority: "normal",
    });
    return data.id;
  },
};

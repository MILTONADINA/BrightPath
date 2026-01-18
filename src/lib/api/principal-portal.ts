/**
 * Principal Portal Service Layer
 * Abstracts Supabase queries for principal-facing pages
 */

import { supabase } from "@/integrations/supabase/client";

export const principalPortalService = {
  /**
   * Get pending approvals count (assessments, expenses, leave requests)
   */
  async getPendingApprovals(schoolId: string): Promise<{
    assessments: number;
    expenses: number;
    leaveRequests: number;
  }> {
    // Assessments awaiting principal release (exam_verified but not released)
    const { count: assessmentCount } = await supabase
      .from("assessments")
      .select("*", { count: "exact", head: true })
      .eq("workflow_status", "exam_verified")
      .is("released_at", null);

    let expenseCount = 0;
    let leaveRequestCount = 0;

    try {
      const { count: expenseApprovalCount, error: expenseError } = await supabase
        .from("expense_approvals")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending")
        .eq("school_id", schoolId);

      if (!expenseError && expenseApprovalCount !== null) {
        expenseCount = expenseApprovalCount;
      }
    } catch {
      // Table doesn't exist, ignore
    }

    try {
      const { count: leaveRequestApprovalCount, error: leaveError } = await supabase
        .from("staff_leave_requests")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending")
        .eq("school_id", schoolId);

      if (!leaveError && leaveRequestApprovalCount !== null) {
        leaveRequestCount = leaveRequestApprovalCount;
      }
    } catch {
      // Table doesn't exist, ignore
    }

    return {
      assessments: assessmentCount || 0,
      expenses: expenseCount,
      leaveRequests: leaveRequestCount,
    };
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
    const { data } = await supabase
      .from("notifications")
      .select("id, subject, channel, status, created_at, metadata")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(limit);

    return (data || []) as {
      id: string;
      subject: string | null;
      channel: string | null;
      status: string | null;
      created_at: string;
      metadata: unknown;
    }[];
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
      const { data, error } = await supabase
        .from("calendar_events")
        .select("id, title, start_date, end_date, event_type")
        .eq("school_id", schoolId)
        .gte("start_date", today)
        .order("start_date", { ascending: true })
        .limit(limit);

      if (error) {
        if (error.code === "PGRST116" || error.code === "42P01" || error.code === "P0001") {
          return [];
        }
        throw error;
      }

      return (data || []) as {
        id: string;
        title: string;
        start_date: string;
        end_date: string;
        event_type: string | null;
      }[];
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
    const alerts: { type: string; message: string; action?: string }[] = [];

    try {
      const { data: mpesaSettings, error: mpesaError } = await supabase
        .from("payment_gateway_settings")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("gateway_type", "mpesa")
        .maybeSingle();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mpesaData = mpesaSettings as Record<string, any> | null;
      if (!mpesaError && !mpesaData?.is_enabled) {
        alerts.push({
          type: "integration",
          message: "M-Pesa integration not configured",
          action: "/settings/integrations",
        });
      }
    } catch {
      // Table doesn't exist, ignore
    }

    try {
      const { data: smsSettings, error: smsError } = await supabase
        .from("sms_settings")
        .select("*")
        .eq("tenant_id", tenantId)
        .maybeSingle();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const smsData = smsSettings as Record<string, any> | null;
      if (!smsError && !smsData?.is_enabled) {
        alerts.push({
          type: "integration",
          message: "SMS service is not set up",
          action: "/settings/integrations",
        });
      }
    } catch {
      // Table doesn't exist, ignore
    }

    return alerts;
  },

  /**
   * Get overdue fees summary
   */
  async getOverdueFees(tenantId: string): Promise<{ count: number; total: number }> {
    try {
      const today = new Date().toISOString().split("T")[0];
      const { data: invoices, error } = await supabase
        .from("invoices")
        .select("id, balance, due_date, status")
        .eq("tenant_id", tenantId)
        .lt("due_date", today)
        .neq("status", "paid");

      if (error) {
        if (error.code === "PGRST116" || error.code === "42P01" || error.code === "P0001") {
          return { count: 0, total: 0 };
        }
        throw error;
      }

      const overdueInvoices = invoices?.filter((inv) => {
        const balance = Number(inv.balance) || 0;
        return balance > 0;
      }) || [];

      const total = overdueInvoices.reduce((sum, inv) => sum + (Number(inv.balance) || 0), 0);
      return { count: overdueInvoices.length, total };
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
    const { data, error } = await supabase
      .from("terms")
      .select("id, name, start_date, end_date")
      .eq("tenant_id", tenantId)
      .eq("is_current", true)
      .maybeSingle();

    if (error) throw error;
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
    const { data, error } = await supabase
      .from("assessments")
      .select(`
        id,
        name,
        type,
        max_marks,
        due_date,
        is_published,
        created_at,
        terms(id, name)
      `)
      .eq("tenant_id", tenantId)
      .eq("term_id", termId)
      .order("name");

    if (error) throw error;
    return (data || []) as {
      id: string;
      name: string;
      type: string;
      max_marks: number;
      due_date: string | null;
      is_published: boolean;
      created_at: string;
      terms?: { id: string; name: string } | null;
    }[];
  },

  /**
   * Get grade stats per assessment
   */
  async getGradeStats(tenantId: string, termId: string): Promise<{
    assessment_id: string;
    entered_count: number;
  }[]> {
    const { data, error } = await supabase
      .from("grades")
      .select("assessment_id")
      .eq("tenant_id", tenantId)
      .eq("term_id", termId);

    if (error) throw error;

    const counts = new Map<string, number>();
    (data || []).forEach((grade) => {
      const count = counts.get(grade.assessment_id) || 0;
      counts.set(grade.assessment_id, count + 1);
    });

    return Array.from(counts.entries()).map(([assessment_id, entered_count]) => ({
      assessment_id,
      entered_count,
    }));
  },

  /**
   * Get total active students count
   */
  async getTotalActiveStudents(tenantId: string): Promise<number> {
    const { count, error } = await supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("enrollment_status", "active");

    if (error) throw error;
    return count || 0;
  },

  /**
   * Bulk publish assessments
   */
  async publishAssessments(tenantId: string, assessmentIds: string[]): Promise<void> {
    const { error } = await supabase
      .from("assessments")
      .update({ is_published: true })
      .in("id", assessmentIds)
      .eq("tenant_id", tenantId);

    if (error) throw error;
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
    const { data, error } = await supabase
      .from("assessments")
      .select(`
        id,
        name,
        type,
        max_marks,
        due_date,
        is_published,
        created_at,
        terms(name)
      `)
      .eq("tenant_id", tenantId)
      .eq("is_published", false)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []) as {
      id: string;
      name: string;
      type: string;
      max_marks: number;
      due_date: string | null;
      is_published: boolean;
      created_at: string;
      terms?: { name: string } | null;
    }[];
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
      const { data, error } = await supabase
        .from("staff_leave_requests")
        .select(`
          id,
          start_date,
          end_date,
          leave_type,
          reason,
          status,
          created_at,
          staff(
            profiles(full_name)
          )
        `)
        .eq("tenant_id", tenantId)
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (error) {
        if (error.code === "PGRST116" || error.code === "42P01") {
          return [];
        }
        throw error;
      }
      return (data || []) as {
        id: string;
        start_date: string;
        end_date: string;
        leave_type: string;
        reason: string;
        status: string;
        created_at: string;
        staff?: { profiles?: { full_name: string } | null } | null;
      }[];
    } catch {
      return [];
    }
  },

  /**
   * Approve/publish single assessment
   */
  async approveAssessment(tenantId: string, assessmentId: string): Promise<void> {
    const { error } = await supabase
      .from("assessments")
      .update({ is_published: true })
      .eq("id", assessmentId)
      .eq("tenant_id", tenantId);

    if (error) throw error;
  },

  /**
   * Approve leave request
   */
  async approveLeaveRequest(tenantId: string, requestId: string, approverId: string): Promise<void> {
    const { error } = await supabase
      .from("staff_leave_requests")
      .update({
        status: "approved",
        approved_by: approverId,
        approved_at: new Date().toISOString(),
      })
      .eq("id", requestId)
      .eq("tenant_id", tenantId);

    if (error) throw error;
  },

  /**
   * Deny leave request
   */
  async denyLeaveRequest(tenantId: string, requestId: string, approverId: string): Promise<void> {
    const { error } = await supabase
      .from("staff_leave_requests")
      .update({
        status: "rejected",
        approved_by: approverId,
        approved_at: new Date().toISOString(),
      })
      .eq("id", requestId)
      .eq("tenant_id", tenantId);

    if (error) throw error;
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
    const [staffResult, studentsResult, parentsResult] = await Promise.all([
      supabase
        .from("staff")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("status", "active"),
      supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("enrollment_status", "active"),
      supabase
        .from("guardians")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId),
    ]);

    return {
      staff: staffResult.count || 0,
      students: studentsResult.count || 0,
      parents: parentsResult.count || 0,
    };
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
    const { data, error } = await supabase
      .from("announcements")
      .select("id, title, content, target_audience, is_published, publish_at, created_at, priority")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data || []) as {
      id: string;
      title: string;
      content: string;
      target_audience: string;
      is_published: boolean;
      publish_at: string;
      created_at: string;
      priority: string | null;
    }[];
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
    const now = new Date().toISOString();

    const { data, error } = await supabase
      .from("announcements")
      .insert({
        tenant_id: tenantId,
        author_id: authorId,
        title: title.trim(),
        content: content.trim(),
        target_audience: targetAudience,
        is_published: true,
        publish_at: now,
        priority: "normal",
      })
      .select("id")
      .single();

    if (error) throw error;
    return data.id;
  },
};

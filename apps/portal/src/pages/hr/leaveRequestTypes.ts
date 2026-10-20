/**
 * Types and constants for StaffLeaveRequests
 */

export const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  pending: "warning",
  approved: "success",
  partially_approved: "success",
  rejected: "destructive",
};

export interface LeaveRequest {
  id: string;
  staff_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason?: string;
  reason_category?: string | null;
  status: string;
  version?: number;
  created_at: string;
  staff?: { first_name: string; last_name: string };
}

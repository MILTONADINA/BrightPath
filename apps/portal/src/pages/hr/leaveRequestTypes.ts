/**
 * Types and constants for StaffLeaveRequests
 */

export const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
};

export interface LeaveRequest {
  id: string;
  staff_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason?: string;
  status: string;
  created_at: string;
  staff?: { first_name: string; last_name: string };
}

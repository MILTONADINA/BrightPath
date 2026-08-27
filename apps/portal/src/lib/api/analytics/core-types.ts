export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalStaff: number;
  totalClasses: number;
  attendanceRate: number | null;
  collectionRate?: number;
  passRate: number;
  /** Exact decimal money scoped to `currency`; omitted without finance access. */
  revenue?: string;
  currency?: string;
  pendingInvites: number;
}

export interface AttendanceTrend {
  date: string;
  present: number;
  absent: number;
  late: number;
  total: number;
  rate: number;
}

export interface FinancialTrend {
  month: string;
  invoiced: string;
  collected: string;
  outstanding: string;
}

export interface AcademicPerformance {
  subjectId: string;
  subjectName: string;
  averageScore: number;
  passRate: number;
  studentCount: number;
}

export interface OnboardingFunnelData {
  total_started: number;
  step_completion: StepMetrics[];
  overall_completion_rate: number;
  avg_completion_time: number;
}

export interface StepMetrics {
  step_name: string;
  step_order: number;
  completed: number;
  abandoned: number;
  avg_time_spent: number;
  conversion_rate: number;
}

export interface EngagementSummary {
  logins: number;
  assignmentSubmissions: number;
  /** The backend's authoritative reporting window (currently `30d`). */
  period: string;
}

export interface UsageData {
  seats_used?: number;
  staff_count?: number;
  sms_sent?: number;
  whatsapp_sent?: number;
  storage_gb?: number;
  periodStart?: string;
  periodEnd?: string;
  api_calls?: number | null;
}

export interface UsageSnapshot {
  id: string;
  tenant_id: string;
  snapshot_date: string;
  seats_used: number;
  sms_sent: number;
  whatsapp_sent: number;
  storage_gb: number;
  api_calls: number;
  created_at: string;
}

export interface OnboardingState {
  id: string;
  user_id: string;
  tenant_id: string;
  persona: string;
  current_step: number;
  total_steps: number;
  completed_steps: number[];
  skipped_steps: number[];
  correlation_id: string;
  metadata: Record<string, unknown>;
  started_at: string;
  completed_at: string | null;
  last_updated_at: string;
  created_at: string;
}

export interface SystemHealthMetric {
  id: string;
  tenant_id: string;
  metric_type: string;
  value: number;
  unit: string;
  metadata: Record<string, unknown>;
  recorded_at: string;
  created_at: string;
}

export interface ValidationRules {
  student_id_format?: { type: string; length: number; label: string };
  employee_number_format?: { type: string; min_length: number; max_length: number; label: string };
  admission_number_format?: { type: string; min_length: number; max_length: number; label: string };
  password_rules?: {
    min_length: number;
    require_uppercase: boolean;
    require_number: boolean;
    require_symbol: boolean;
    label: string;
  };
  phone_format?: { type: string; format: string; label: string };
  email_domain_validation?: { enabled: boolean; domains: string[]; label: string };
}

export interface NetworkAnalytics {
  total_institutions: number;
  total_students: number;
  total_active_invoices: number;
  /** Exact decimal money returned for the aggregate month. */
  total_revenue_month: string;
  avg_attendance_rate: number;
  institutions: Array<{
    tenant_id: string;
    name: string;
    student_count: number;
    active_plan: string | null;
  }>;
}

export interface SchoolStats {
  totalStudents: number;
  activeStudents: number;
  totalStaff: number;
  totalClasses: number;
  attendanceRate: number;
  collectionRate: number;
}

export interface OnboardingStatsResult {
  totalProfiles: number;
  completedProfiles: number;
  pendingVerification: number;
  completionRate: number;
}

export interface PerformanceMetric {
  id: string;
  tenant_id?: string;
  page_route: string;
  metric_name: string;
  value: number;
  user_agent?: string;
  device_type?: string;
  created_at: string;
}

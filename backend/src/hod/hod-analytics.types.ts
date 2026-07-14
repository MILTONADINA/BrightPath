/**
 * Response shapes for the HOD department-analytics reads, mirroring the portal
 * contracts in apps/portal/src/lib/api/hod/analytics.ts. Kept in their own file
 * so HodAnalyticsService stays under the 200-line service cap.
 */

/** Full course/subject detail row (DepartmentCourses page). */
export interface DepartmentCourseDetailed {
  id: string;
  code: string;
  name: string;
  description?: string;
  /** No credit column on `subjects` — omitted (see analytics service note). */
  credits?: number;
  /** No level column on `subjects` — omitted. */
  level?: string;
  status?: string;
}

/** Minimal course/subject row for the analytics course count. */
export interface DepartmentAnalyticsCourse {
  id: string;
  name: string;
  code: string;
}

/** A staff member joined to the subjects (courses) they teach. */
export interface DepartmentStaffAssignment {
  id: string;
  name: string;
  email: string;
  courses: string[];
}

/** Delegate-candidate option for the AddDelegationDialog. */
export interface DelegationStaffOption {
  user_id: string;
  profiles: { full_name: string; email: string };
}

/** Richer staff profile card row (DepartmentStaff page). */
export interface DepartmentStaffMember {
  is_primary: boolean;
  staff: {
    id: string;
    employee_number?: string;
    hire_date?: string;
    profile: {
      id: string;
      full_name: string;
      email?: string;
      phone?: string;
      avatar_url?: string;
    };
  };
}

/** Assessment-coverage bar for one subject (DepartmentAnalytics charts). */
export interface DepartmentCoverageItem {
  subject_code: string;
  planned_assessments: number;
  completed_assessments: number;
  coverage_percentage: number;
  term_name?: string;
  /** Nested form the chart reads as `c.terms?.name`. */
  terms?: { name: string };
}

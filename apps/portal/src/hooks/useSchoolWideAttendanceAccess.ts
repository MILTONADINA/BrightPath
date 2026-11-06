import { useAuth } from "@/contexts/AuthContext";
import { SCHOOL_WIDE_ATTENDANCE_ROLES } from "@/lib/constants/attendance";

/**
 * True when the signed-in user holds a school-leadership role allowed to read
 * school-wide attendance figures (INV-TENANCY-020). Callers gate the school
 * total and trend queries on it so other roles never issue the request.
 */
export function useHasSchoolWideAttendanceRole(): boolean {
  const { hasRole } = useAuth();
  return SCHOOL_WIDE_ATTENDANCE_ROLES.some((role) => hasRole(role));
}

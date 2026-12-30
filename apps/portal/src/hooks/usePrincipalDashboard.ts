/**
 * Hook for Principal Dashboard data fetching
 * Extracted from PrincipalDashboard page
 */

import { useQuery } from '@tanstack/react-query';
import { exactMoneyRatioPercent } from '@/lib/exact-money';
import { useAuth } from '@/contexts/AuthContext';
import { useSchoolStats } from '@/hooks/useSchoolStats';
import { useStaffStats } from '@/hooks/useStaff';
import { useSchoolAttendanceStats } from '@/hooks/useAttendanceStats';
import { useHasSchoolWideAttendanceRole } from '@/hooks/useSchoolWideAttendanceAccess';
import { useFeeStats } from '@/hooks/useFees';
import { useAssessments } from '@/hooks/useGrades';
import { principalPortalService } from '@/lib/api/principal-portal';

export function usePrincipalDashboard() {
  const { profile } = useAuth();
  // INV-TENANCY-020: deputy_academics reaches this page but not the school total.
  const attendanceRestricted = !useHasSchoolWideAttendanceRole();

  const { data: studentStats, isLoading: studentsLoading, error: studentsError } = useSchoolStats();

  const { data: staffData, isLoading: staffLoading, error: staffError } = useStaffStats();

  const {
    data: attendanceStats,
    isLoading: attendanceLoading,
    error: attendanceError,
  } = useSchoolAttendanceStats();

  const { data: feeStats, isLoading: feesLoading, error: feesError } = useFeeStats();

  const {
    data: assessments,
    isLoading: assessmentsLoading,
  } = useAssessments();

  const { data: pendingApprovals, error: approvalsError } = useQuery({
    queryKey: ['pending-approvals', profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return { assessments: 0, expenses: 0, leaveRequests: 0 };
      return principalPortalService.getPendingApprovals(profile.school_id);
    },
    enabled: !!profile?.school_id,
  });

  const { data: recentCommunications, error: communicationsError } = useQuery({
    queryKey: ['recent-communications', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return principalPortalService.getRecentCommunications(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: upcomingEvents, error: eventsError } = useQuery({
    queryKey: ['upcoming-events', profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      return principalPortalService.getUpcomingEvents(profile.school_id);
    },
    enabled: !!profile?.school_id,
  });

  const { data: systemAlerts, error: alertsError } = useQuery({
    queryKey: ['system-alerts', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return principalPortalService.getSystemAlerts(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: overdueFees, error: overdueFeesError } = useQuery({
    queryKey: ['overdue-fees', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { count: 0, total: '0.00', currency: null };
      return principalPortalService.getOverdueFees(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  const isLoading =
    studentsLoading || staffLoading || attendanceLoading || feesLoading || assessmentsLoading;

  const criticalError = studentsError || staffError || feesError;

  // Calculate metrics
  const totalStudents = studentStats?.totalStudents || 0;
  const totalStaff = staffData?.totalStaff ?? 0;
  // A failed /attendance/stats/school read is NOT a school with nobody present:
  // substituting 0 printed "Today's Attendance — 0% — 0 present, 0 absent" over a
  // fully-marked register. null means "not measured" and the stats grid renders
  // it as unavailable, exactly like a failed approvals count.
  const attendanceUnavailable = Boolean(attendanceError) || !attendanceStats;
  const attendanceRate = attendanceUnavailable ? null : (attendanceStats.attendanceRate ?? null);
  const attendancePresent = attendanceUnavailable ? null : (attendanceStats.present ?? null);
  const attendanceAbsent = attendanceUnavailable ? null : (attendanceStats.absent ?? null);
  const feeCollectionRate = feeStats
    ? (exactMoneyRatioPercent(feeStats.totalCollected, feeStats.totalInvoiced) ?? 0)
    : 0;
  // DLP-3a / INV-TRUTH-001: a null section was not counted. A sum that is
  // missing a section is not the total, so no total (and no "All clear") exists.
  const sections = [
    pendingApprovals?.assessments,
    pendingApprovals?.expenses,
    pendingApprovals?.leaveRequests,
  ];
  const pendingCount =
    !approvalsError && sections.every((count): count is number => typeof count === 'number')
      ? sections.reduce((total, count) => total + count, 0)
      : null;

  return {
    isLoading,
    criticalError,
    totalStudents,
    totalStaff,
    attendanceRate,
    attendancePresent,
    attendanceAbsent,
    attendanceRestricted,
    attendanceStats,
    attendanceError,
    feeCollectionRate,
    pendingCount,
    approvalsError,
    assessments,
    recentCommunications,
    communicationsError,
    upcomingEvents,
    eventsError,
    systemAlerts,
    alertsError,
    overdueFees,
    overdueFeesError,
  };
}

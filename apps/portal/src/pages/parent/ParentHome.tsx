/**
 * Parent Home Dashboard
 * Comprehensive dashboard for parents with child data
 * Matches specification: Child selector (if multiple), fee summary, academic performance, attendance, communications, events
 */

import { useState } from "react";
import PersonIcon from "@mui/icons-material/Person";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { studentPortalService } from "@/lib/api/student-portal";
import { useMyLearners } from "@/hooks/useParent/learners";
import { useUnreadMessages } from "@/hooks/useCommunication";
import { useStudentStats } from "@/hooks/useStudentStats";
import { fetchEffectiveGradeScale } from "@/lib/api/grades";
import { letterFromScale } from "@/lib/grades/letter-from-scale";
import { useStudentUpcomingEvents } from "@/hooks/useCalendarEvents";
import { useStudentFeeSummaryDashboard } from "@/hooks/useStudents";
import { useStudentAttendanceStats } from "@/hooks/useAttendanceStats";
import { learnerCapabilities } from "@/lib/relationships/learner-purposes";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import {
  normalizeCurrencyCode,
  type FeeCurrencyResolution,
} from "@/lib/fee-currency";
import { ParentHomeStatCards } from "./ParentHomeStatCards";
import { ParentHomeDetailSections } from "./ParentHomeDetailSections";
import { ParentLearnerCard, ParentLearnerPicker } from "./ParentLearnerPicker";

export default function ParentHome() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [selectedLearnerId, setSelectedLearnerId] = useState<string | null>(null);

  // G-04: the live learner set and purposes only. The request names no parent
  // id — the server derives the party, tenant and schools from the session
  // (R15) — so a revoked relationship leaves the next read (FR-012).
  const {
    data: learnersData,
    isLoading: learnersLoading,
    error: learnersError,
    refetch: refetchLearners,
  } = useMyLearners();
  const learners = learnersData ?? [];

  // Auto-select the first learner the server listed.
  const selectedLearner = learners.find((l) => l.learner_id === selectedLearnerId) ?? learners[0];
  const learnerId = selectedLearner?.learner_id ?? "";
  const capabilities = learnerCapabilities(selectedLearner?.purposes);
  // P-02 / G-04: a purpose the relationships do not hold is never read. The
  // downstream queries stay disabled on an empty id instead of fetching a
  // projection the learner has not delegated and discarding the refusal.
  const attendanceLearnerId = capabilities.canViewAttendance ? learnerId : "";
  const feesLearnerId = capabilities.canViewFees ? learnerId : "";
  // FR-014: no guardian or payer sees grades in the first profile, so the
  // grade-stats read is never issued (a payer was refused it and the whole
  // dashboard failed).
  const gradesLearnerId = capabilities.canViewGrades ? learnerId : "";

  // Get current term for academic performance
  const { data: currentTerm } = useQuery({
    queryKey: ["current-term", profile?.school_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      const terms = await studentPortalService.getTerms(profile.tenant_id);
      return terms.find(t => t.is_current) || null;
    },
    enabled: !!profile?.tenant_id,
  });

  // Use new hooks for parent dashboard data (only if we have a child selected)
  const {
    data: feeSummaryData,
    error: feeSummaryError,
    refetch: refetchFeeSummary,
  } = useStudentFeeSummaryDashboard(feesLearnerId);
  const { data: statsData, error: statsError, refetch: refetchStats } = useStudentStats(gradesLearnerId, undefined, currentTerm?.id || undefined);
  const {
    data: attendanceStats,
    error: attendanceError,
    refetch: refetchAttendance,
  } = useStudentAttendanceStats(attendanceLearnerId);
  const { data: unreadMessages, error: unreadError, refetch: refetchUnread } = useUnreadMessages(profile?.id || "", learnerId || undefined);
  const { data: upcomingEvents, error: upcomingError, refetch: refetchUpcoming } = useStudentUpcomingEvents(learnerId, 3);

  // Transform fee summary to match expected format. The backend
  // (GET /finance/students/:id/summary) nests the totals under `summary`
  // as { totalInvoiced, totalPaid, balance } — reading them flat/undefined
  // is what made the parent dashboard always show KES 0 owed.
  //
  // The three totals sum across every owing invoice, and invoices.currency is
  // VARCHAR(3) per ROW, so no single denomination describes them. The cards
  // used to hand them to formatCurrency(), whose default parameter is "KES" —
  // a school billing KES 300,000 + USD 10,000 was shown "KSh 310,000". The
  // resolution travels with the numbers so the cards can print "Mixed
  // currencies" instead, exactly as ChildFees already does.
  const feeCurrency: FeeCurrencyResolution = (() => {
    if (!feeSummaryData) return { kind: "unavailable" };
    const codes = feeSummaryData.summary?.currencies;
    // An older backend omits the field entirely — that is unknown, not KES.
    if (!Array.isArray(codes)) return { kind: "unavailable" };
    if (codes.length === 0) return { kind: "empty" };
    if (codes.length > 1) return { kind: "mixed" };
    const single = normalizeCurrencyCode(codes[0]);
    return single ? { kind: "single", currency: single } : { kind: "unavailable" };
  })();

  const feeSummary = feeSummaryData ? {
    totalOwed: feeSummaryData.summary?.totalInvoiced ?? "0.00",
    totalPaid: feeSummaryData.summary?.totalPaid ?? "0.00",
    balance: feeSummaryData.summary?.balance ?? "0.00",
    invoices: [],
  } : { totalOwed: "0.00", totalPaid: "0.00", balance: "0.00", invoices: [] };

  // INV-CONTRACT-006: the term average is lettered with the SCHOOL'S bands —
  // the same ones the server stamps each mark with — or not lettered at all.
  // This dashboard used to run the average through calculateGrade(), a private
  // 12-band ladder ("A-", "B+", "C-"…) no tenant configured, so a child on 82%
  // was "A-" to the parent and "B" to the student on the same marks. A failed
  // read leaves `gradeBands` undefined, and letterFromScale returns null rather
  // than inventing a ladder; the cards then show the percentage alone.
  const { data: gradeBands } = useQuery({
    queryKey: ["effective-grade-scale"],
    queryFn: fetchEffectiveGradeScale,
    staleTime: 10 * 60 * 1000,
  });

  // Map grade stats (GET /grades/student/:id/stats) into the card shape the
  // ParentHome cards consume: { average, grade, termName }. Null when the
  // student has no graded assessments so the "no grades yet" empty state shows
  // instead of a misleading 0%.
  const academicPerformance = statsData && statsData.totalAssessments > 0 ? {
    average: statsData.averagePercentage,
    grade: letterFromScale(statsData.averagePercentage, gradeBands),
    termName: currentTerm?.name,
  } : null;

  // INV-TRUTH-001: absence caused by a rejected read is not a measured 0%.
  // Null travels into both attendance renderers so they print an unavailable
  // state; the old zero-filled object turned every outage into a real-looking
  // attendance record.
  const attendanceSummary = attendanceStats ? {
    present: attendanceStats.present || 0,
    absent: attendanceStats.absent || 0,
    late: attendanceStats.late || 0,
    rate: attendanceStats.attendanceRate || 0,
  } : null;
  const dashboardDetailError = feeSummaryError ?? attendanceError ?? null;

  // Transform recent communications from unread messages
  const recentCommunications = unreadMessages?.map(msg => ({
    id: msg.id,
    subject: msg.subject || "No subject",
    channel: msg.type,
    status: "unread",
    created_at: msg.created_at,
    sender_id: "",
    profiles: { full_name: msg.sender_name },
  })) || [];
  // INV-TRUTH-004: unreadForParent returns at most 100 communication rows; this
  // is a loaded-window count, never the parent's complete unread total.
  const unreadMessagesLoaded = recentCommunications.length;

  // INV-TRUTH-001: `learners` is `learnersData ?? []`, so it is ALWAYS an array
  // and a truthiness test on it is dead code. The condition must test the
  // QUERY's error, not the derived array's truthiness: a rejected
  // GET /relationships/me/learners is a refusal, not "no children linked".
  // INV-TRUTH-001: stats, unread mail, and events outages are not zero/empty
  // dashboard facts; suppress the success dashboard and retry every read.
  const dashboardReadError = learnersError ?? statsError ?? unreadError ?? upcomingError;
  const criticalError = !learnersLoading && !!dashboardReadError;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Parent Dashboard" description="Track your child's progress" />
      <Box>
        <Button onClick={() => { void navigate("/parent/diet-limits"); }} sx={{ minHeight: 48 }}>
          Diet limits
        </Button>
      </Box>

      {criticalError && (
        <ErrorState
          error={dashboardReadError}
          title="Failed to load dashboard"
          message="We couldn't load your children's information. Please try again."
          retry={() => { void Promise.all([refetchLearners(), refetchStats(), refetchUnread(), refetchUpcoming()]); }}
        />
      )}

      {learnersLoading && !learnersData && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
      )}

      {criticalError ? null : learners.length === 0 ? (
        // Only a SUCCESSFUL read of zero learners may print the "not linked" copy.
        !learnersLoading && !criticalError && (
          <Card>
            <CardContent sx={{ py: 6, textAlign: 'center' }}>
              <PersonIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>No children linked to your account</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Please contact the school to link your child's account to your parent profile.
              </Box>
            </CardContent>
          </Card>
        )
      ) : (
        <>
          <ParentLearnerPicker learners={learners} selectedId={selectedLearnerId} onSelect={setSelectedLearnerId} />

          {selectedLearner && (
            <>
              <ParentLearnerCard learner={selectedLearner} />

              {dashboardDetailError && (
                <ErrorState
                  error={dashboardDetailError}
                  title="Some dashboard details could not be loaded"
                  message="Fee or attendance information is unavailable. Please try again."
                  retry={() => void Promise.all([refetchFeeSummary(), refetchAttendance()])}
                />
              )}

              <ParentHomeStatCards
                feeSummary={feeSummary}
                feeCurrency={feeCurrency}
                feeAvailable={!!feeSummaryData && !feeSummaryError}
                feesPermitted={capabilities.canViewFees}
                academicPerformance={academicPerformance}
                attendanceSummary={attendanceSummary}
                attendancePermitted={capabilities.canViewAttendance}
                unreadCount={unreadMessagesLoaded}
                onNavigate={(path) => { void navigate(path); }}
              />

              <ParentHomeDetailSections
                feeSummary={feeSummary}
                feeCurrency={feeCurrency}
                feesPermitted={capabilities.canViewFees}
                academicPerformance={academicPerformance}
                attendanceSummary={attendanceSummary}
                attendancePermitted={capabilities.canViewAttendance}
                recentCommunications={recentCommunications}
                upcomingEvents={upcomingEvents}
                effectiveChildId={learnerId || null}
                onNavigate={(path) => { void navigate(path); }}
              />
            </>
          )}
        </>
      )}
    </Box>
  );
}

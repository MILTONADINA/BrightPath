/**
 * Student Home Dashboard
 * Comprehensive dashboard for students with real-time data
 */

import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useStudentTimetable } from "@/hooks/useTimetable";
import { useStudentAssignments } from "@/hooks/useGrades";
import { useStudentAnnouncements } from "@/hooks/useCommunication";
import { useStudentFeeSummary } from "@/hooks/useFees";
import { useStudentAttendanceStats } from "@/hooks/useAttendanceStats";
import { useStudentProfile, useStudentCoursesCount, useStudentRecentGrades } from "@/hooks/useStudentPortal";
import { useTenantTimetableClock } from "@/hooks/useTenantTimetableClock";
import { normalizeCurrencyCode } from "@/lib/fee-currency";
import { compareExactMoney } from "@/lib/exact-money";
import Box from "@mui/material/Box";
import { TimetableCard, StudentStatsCards } from "./StudentTimetableCard";
import { GradesCard, AttendanceCard, AssignmentsAnnouncementsCards } from "./StudentGradesAttendanceCards";

/** Per-currency rows that still owe money, as exact strings, never summed. */
function owedCurrencyBalances(
  byCurrency: ReadonlyArray<{ currency: string; totalOutstanding: string }> | undefined,
): Array<{ currency: string; amount: string }> {
  if (!Array.isArray(byCurrency)) return [];
  return byCurrency
    .filter((row) => compareExactMoney(row.totalOutstanding, '0.00') === 1)
    .map((row) => ({ currency: row.currency, amount: row.totalOutstanding }));
}

// @db.Time columns serialize as ISO date-times (e.g. "1970-01-01T08:00:00.000Z");
// extract the wall-clock "HH:MM" so split()/map(Number) and rendering work. Plain
// "HH:MM" values pass through unchanged. Mirrors ClassTimetable.tsx.
function fmtTime(t?: string | null): string {
  if (!t) return '';
  const m = t.match(/\d{2}:\d{2}/);
  return m ? m[0] : t;
}

export default function StudentHome() {
  const { profile } = useAuth();

  const { data: studentData, isLoading: studentLoading, error: studentError } = useStudentProfile();

  const studentWithEnrollments = studentData as {
    student_enrollments?: Array<{ class_sections?: { name?: string } | null }>;
  } | undefined;
  const currentClass = studentWithEnrollments?.student_enrollments?.[0]?.class_sections?.name;

  const { weekday, minuteOfDay: currentTime, dateLabel } =
    useTenantTimetableClock();
  const dayNames = ['', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const todayDayName = dayNames[weekday];

  const { data: studentTimetable, isError: timetableError } = useStudentTimetable(studentData?.id || "");
  type TimetableSlot = {
    id?: string; day_of_week?: string; start_time?: string; end_time?: string;
    subjects?: { name?: string } | null; room?: string | null;
  };
  const todaySlots = (studentTimetable || [])
    .filter((slot: TimetableSlot) => slot.day_of_week?.toLowerCase() === todayDayName)
    .map((slot: TimetableSlot) => ({
      ...slot,
      start_time: fmtTime(slot.start_time),
      end_time: fmtTime(slot.end_time),
    })) as TimetableSlot[];

  const currentPeriod = todaySlots.find((slot: TimetableSlot) => {
    if (!slot.start_time || !slot.end_time) return false;
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    const [endHour, endMin] = slot.end_time.split(":").map(Number);
    return currentTime >= startHour * 60 + startMin && currentTime <= endHour * 60 + endMin;
  });

  const nextPeriod = todaySlots.find((slot: TimetableSlot) => {
    if (!slot.start_time) return false;
    const [startHour, startMin] = slot.start_time.split(":").map(Number);
    return currentTime < startHour * 60 + startMin;
  });

  const { data: coursesCount, isError: coursesError } = useStudentCoursesCount(studentData?.id);
  const { data: recentGrades, isError: gradesError, refetch: refetchGrades } = useStudentRecentGrades(studentData?.id);
  const {
    data: attendanceStats,
    isLoading: attendanceLoading,
    isError: attendanceError,
    refetch: refetchAttendance,
  } = useStudentAttendanceStats(studentData?.id || "");

  // INV-TRUTH-001: this `: { rate: 0 }` fallback rendered "Attendance Rate 0%" —
  // a disciplinary-grade claim about the student — whenever /attendance/stats
  // failed. The zeroed summary is now only used when the read SUCCEEDED and
  // returned nothing; a failure renders an ErrorState instead (see below).
  const attendanceSummary = attendanceStats
    ? { present: attendanceStats.present, absent: attendanceStats.absent, late: attendanceStats.late, rate: attendanceStats.attendanceRate }
    : null;

  const { data: assignmentsData, isError: assignmentsError, refetch: refetchAssignments } = useStudentAssignments(studentData?.id || "");
  const { data: announcements, isError: announcementsError } = useStudentAnnouncements(studentData?.id || "");
  // `data`, not the query object: `useStudentFeeSummary(...)` returns the
  // react-query result, so reading a payload field off it is always undefined.
  const { data: feeSummary, isError: feeError } = useStudentFeeSummary(studentData?.id || "");

  // `status` is projected by the API but absent from AssignmentWithDetails.
  const statusOf = (a: object): unknown => Reflect.get(a, "status");
  const assignments = assignmentsData ? {
    pending: assignmentsData.filter((a) => statusOf(a) === "draft" || statusOf(a) === "submitted").length,
    submitted: assignmentsData.filter((a) => statusOf(a) === "released").length,
  } : { pending: 0, submitted: 0 };

  // The endpoint names it `summary.balance`; `totalOutstanding` appears
  // nowhere in the payload, so this card reported "None / All clear" to every
  // student regardless of what they owed.
  // INV-TRUTH-001: `?? 0` then did the same thing for a FAILED read — a 5xx on
  // /fees/summary printed "Outstanding Fees: None — All clear" to a student who
  // owed money. `null` now means "unavailable" and the tile renders an em dash;
  // only a loaded summary can produce a figure, including a genuine zero.
  // FR-033: `balance` is null when the ledger spans several currencies. Null is
  // not zero, so owed currencies come from byCurrency instead. A null balance
  // with nothing owed is an empty or settled ledger: a genuine zero.
  const owedByCurrency = feeError || !feeSummary ? [] : owedCurrencyBalances(feeSummary.summary?.byCurrency);
  const outstandingFees = feeError || !feeSummary
    ? null
    : (feeSummary.summary?.balance ?? (owedByCurrency.length > 0 ? null : '0.00'));
  const outstandingFeesCurrency = (() => {
    if (feeError || !feeSummary) return undefined;
    const currencies = feeSummary.summary?.currencies;
    // The backend names every distinct ledger denomination. A dashboard total
    // has one display currency only when that authoritative set has one valid
    // ISO code; omitted, empty, mixed, or malformed metadata stays unknown.
    if (!Array.isArray(currencies) || currencies.length !== 1) return undefined;
    return normalizeCurrencyCode(currencies[0]) ?? undefined;
  })();
  const criticalError = studentError && !studentData && !studentLoading;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title={studentData ? `Welcome back, ${profile?.full_name || "Student"}!` : "Student Home"}
        description={studentData ? `Today is ${dateLabel}${currentPeriod ? ` • ${currentPeriod.subjects?.name || "Class"} (${currentPeriod.start_time} - ${currentPeriod.end_time})` : ""}` : "Your academic progress and schedule"}
      />

      {criticalError && (
        <ErrorState error={studentError} title="Failed to load dashboard" message="We couldn't load your student information. Please try again." retry={() => window.location.reload()} />
      )}

      {!studentData && !studentLoading && !criticalError && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ErrorIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>Student profile not found</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>This account may not be linked to a student profile. Please contact your administrator.</Box>
          </CardContent>
        </Card>
      )}

      {studentLoading && !studentData && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}><LoadingSpinner /></Box>
      )}

      {studentData && (
        <>
          <TimetableCard currentClass={currentClass} currentPeriod={currentPeriod} nextPeriod={nextPeriod} todaySlots={todaySlots} timetableError={timetableError} />
          {/* A failed read is passed down as `null`, never as 0 (INV-TRUTH-001). */}
          <StudentStatsCards
            coursesCount={coursesError ? null : coursesCount ?? 0}
            todaySlotsCount={timetableError ? null : todaySlots.length}
            recentGradesCount={gradesError ? null : recentGrades?.length ?? 0}
            outstandingFees={outstandingFees}
            outstandingFeesCurrency={outstandingFeesCurrency}
            outstandingFeesByCurrency={owedByCurrency}
          />
          {/* Every "No X yet" line below is a statement about the student's record,
              so none of them may stand in for a failed read (INV-TRUTH-001). */}
          {gradesError ? (
            <ErrorState title="Grades unavailable" message="We couldn't load your recent grades." retry={() => { void refetchGrades(); /* void: TanStack refetch does not reject by default */ }} />
          ) : (
            <GradesCard recentGrades={recentGrades} />
          )}
          {attendanceLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><LoadingSpinner /></Box>
          ) : attendanceError || !attendanceSummary ? (
            <ErrorState
              title="Attendance unavailable"
              message="We couldn't load your attendance record. This is not a 0% attendance rate."
              retry={() => { void refetchAttendance(); /* void: TanStack refetch does not reject by default */ }}
            />
          ) : (
            <AttendanceCard attendanceSummary={attendanceSummary} />
          )}
          {assignmentsError || announcementsError ? (
            <ErrorState title="Assignments unavailable" message="We couldn't load your assignments and announcements." retry={() => { void refetchAssignments(); /* void: TanStack refetch does not reject by default */ }} />
          ) : (
            <AssignmentsAnnouncementsCards assignments={assignments} announcements={announcements} />
          )}
        </>
      )}
    </Box>
  );
}

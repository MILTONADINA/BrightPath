/**
 * Student Timetable Card + Stats Cards
 * Extracted from StudentHome.tsx
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { useNavigate } from "react-router-dom";
import { onActivate } from "@/lib/a11y/activate";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { compareExactMoney } from '@/lib/exact-money';
import { formatStoredFeeMoney } from '@/lib/fee-currency';
import { alpha } from "@mui/material/styles";

type TimetableSlot = {
  id?: string;
  day_of_week?: string;
  start_time?: string;
  end_time?: string;
  subjects?: { name?: string } | null;
  room?: string | null;
  [key: string]: unknown;
};

interface TimetableCardProps {
  currentClass: string | undefined;
  currentPeriod: TimetableSlot | undefined;
  nextPeriod: TimetableSlot | undefined;
  todaySlots: TimetableSlot[];
  // INV-TRUTH-001: the caller must tell us when the timetable READ failed. A
  // rejected query leaves `todaySlots` empty, which is indistinguishable from a
  // genuinely free day unless the error travels with the data.
  timetableError?: boolean;
}

export function TimetableCard({ currentClass, currentPeriod, nextPeriod, todaySlots, timetableError = false }: TimetableCardProps) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ fontSize: 20 }} />
          Today's Timetable
        </CardTitle>
        <CardDescription>{currentClass || "Your classes for today"}</CardDescription>
      </CardHeader>
      <CardContent>
        {currentPeriod && (
          <Box sx={{ mb: 2, p: 2, borderRadius: '8px', borderColor: 'primary.main' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <AccessTimeIcon sx={{ fontSize: 20, color: 'primary.main' }} />
              <Box component="span" sx={{ fontWeight: 600, color: 'primary.main' }}>Now</Box>
            </Box>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
              {currentPeriod.subjects?.name || "Class"}
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Room {currentPeriod.room || "TBD"} • {currentPeriod.start_time} - {currentPeriod.end_time}
            </Box>
          </Box>
        )}

        {nextPeriod && !currentPeriod && (
          <Box sx={{ mb: 2, p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <AccessTimeIcon sx={{ fontSize: 20, color: 'secondary.main' }} />
              <Box component="span" sx={{ fontWeight: 600 }}>Next</Box>
            </Box>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 500 }}>
              {nextPeriod.subjects?.name || "Class"}
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Room {nextPeriod.room || "TBD"} • {nextPeriod.start_time} - {nextPeriod.end_time}
            </Box>
          </Box>
        )}

        {timetableError ? (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main', textAlign: 'center', py: 2 }}>
            We couldn't load today's timetable. Your classes may not be shown.
          </Box>
        ) : todaySlots.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {todaySlots.map((slot: TimetableSlot, index: number) => (
              <Box
                key={index}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  p: 1.5,
                  border: 1,
                  borderColor: currentPeriod?.id === slot.id ? 'primary.main' : 'divider',
                  borderRadius: 2,
                  bgcolor: currentPeriod?.id === slot.id
                    ? (t) => alpha(t.palette.primary.main, 0.05)
                    : undefined,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: 'action.hover', px: 1, py: 0.5, borderRadius: 1 }}>
                    {slot.start_time} - {slot.end_time}
                  </Box>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{(slot.subjects as { name?: string } | null | undefined)?.name || "Class"}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Room {slot.room || "TBD"} • Teacher
                    </Box>
                  </div>
                </Box>
                {currentPeriod?.id === slot.id && (
                  <Badge variant="default">Current</Badge>
                )}
              </Box>
            ))}
          </Box>
        ) : (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 2 }}>
            No classes scheduled for today
          </Box>
        )}

        <Button
          variant="outline"
          sx={{ width: '100%', mt: 2 }}
          onClick={() => { void navigate("/student/timetable"); /* void: router navigation does not reject unhandled */ }}
        >
          View Full Timetable <ArrowForwardIcon sx={{ ml: 1, fontSize: 16 }} />
        </Button>
      </CardContent>
    </Card>
  );
}

interface StatsCardsProps {
  // INV-TRUTH-001: every tile below is a factual claim about the student, so a
  // failed read MUST arrive as `null` and render as an unavailable marker. The
  // previous `number` signature forced StudentHome to substitute 0, and a zero
  // is a measurement: "Outstanding Fees: None — All clear" was printed to
  // students during a fee-summary outage, and "My Courses 0" during a roster one.
  coursesCount: number | null;
  todaySlotsCount: number | null;
  recentGradesCount: number | null;
  outstandingFees: string | null;
  // Undefined means the aggregate denomination is unknown. `null` is not
  // accepted here because the stored-row fee contract assigns legacy NULL
  // currencies to KES, while this summary is not a stored row.
  outstandingFeesCurrency?: string;
  // FR-033: a mixed-currency ledger has no scalar balance (outstandingFees is
  // null), so each owed currency is shown here instead. Never summed.
  outstandingFeesByCurrency?: Array<{ currency: string; amount: string }>;
}

/** `—` for an unavailable read; the real figure (including a genuine 0) otherwise. */
const statValue = (n: number | null) => (n === null ? "\u2014" : n.toLocaleString());

export function StudentStatsCards({ coursesCount, todaySlotsCount, recentGradesCount, outstandingFees, outstandingFeesCurrency, outstandingFeesByCurrency }: StatsCardsProps) {
  const navigate = useNavigate();
  // Only a mixed ledger reaches here with a null scalar and owed rows; a read
  // failure passes no rows and keeps the em-dash unavailable state.
  const owedRows = outstandingFees === null ? (outstandingFeesByCurrency ?? []) : [];

  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} role="button" tabIndex={0} onClick={() => { void navigate("/student/grades"); /* void: router navigation does not reject unhandled */ }} onKeyDown={onActivate(() => { void navigate("/student/grades"); /* void: router navigation does not reject unhandled */ })}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>My Courses</CardTitle>
          <MenuBookIcon sx={{ fontSize: 20, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statValue(coursesCount)}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{coursesCount === null ? "Unavailable" : "Enrolled courses"}</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Today's Classes</CardTitle>
          <CalendarTodayIcon sx={{ fontSize: 20, color: 'secondary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statValue(todaySlotsCount)}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{todaySlotsCount === null ? "Unavailable" : "Scheduled classes"}</Box>
        </CardContent>
      </Card>

      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} role="button" tabIndex={0} onClick={() => { void navigate("/student/grades"); /* void: router navigation does not reject unhandled */ }} onKeyDown={onActivate(() => { void navigate("/student/grades"); /* void: router navigation does not reject unhandled */ })}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Recent Grades</CardTitle>
          <DescriptionIcon sx={{ fontSize: 20, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statValue(recentGradesCount)}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{recentGradesCount === null ? "Unavailable" : "Released grades"}</Box>
        </CardContent>
      </Card>

      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} role="button" tabIndex={0} onClick={() => { void navigate("/student/fees"); /* void: router navigation does not reject unhandled */ }} onKeyDown={onActivate(() => { void navigate("/student/fees"); /* void: router navigation does not reject unhandled */ })}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Outstanding Fees</CardTitle>
          <AttachMoneyIcon sx={{ fontSize: 20, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {owedRows.length > 0
              ? owedRows.map((row) => (
                  <Box key={row.currency} component="span" sx={{ display: 'block' }}>
                    {formatStoredFeeMoney(row.amount, row.currency)}
                  </Box>
                ))
              : outstandingFees === null
                ? "\u2014"
                : compareExactMoney(outstandingFees, '0.00') === 1
                  ? formatStoredFeeMoney(outstandingFees, outstandingFeesCurrency)
                  : "None"}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            {owedRows.length > 1
              ? `Payment required in ${owedRows.length} currencies`
              : owedRows.length === 1
                ? "Payment required"
                : outstandingFees === null
                  ? "Balance unavailable"
                  : compareExactMoney(outstandingFees, '0.00') === 1
                    ? "Payment required"
                    : "All clear"}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

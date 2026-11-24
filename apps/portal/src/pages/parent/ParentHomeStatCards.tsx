/**
 * Parent Home Dashboard - Key Metric Cards
 * Extracted from ParentHome.tsx for file size compliance
 */

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ChatIcon from "@mui/icons-material/Chat";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatFeeAggregate,
  type FeeCurrencyResolution,
} from "@/lib/fee-currency";
import { onActivate } from "@/lib/a11y/activate";
import Box from "@mui/material/Box";
import { compareExactMoney } from "@/lib/exact-money";

interface ParentHomeStatCardsProps {
  feeSummary: { totalOwed: string; totalPaid: string; balance: string; invoices: unknown[] };
  /**
   * The denomination of the summed balance, or the fact that there isn't one.
   * These totals span every owing invoice and invoices.currency is per row, so
   * formatCurrency's `currency = "KES"` default silently mislabelled every
   * non-KES tenant and every cross-currency ledger.
   */
  feeCurrency: FeeCurrencyResolution;
  feeAvailable: boolean;
  /** False when the learner's live purposes do not project fees (P-02). */
  feesPermitted?: boolean;
  /**
   * `grade` is the SCHOOL'S band label for the term average, or null when the
   * tenant has no configured scale (or the scale read failed). Null must print
   * as an explicit absence — never as a letter this portal made up.
   */
  academicPerformance: { average: number; grade: string | null; termName?: string } | null | undefined;
  attendanceSummary: { present: number; absent: number; late: number; rate: number } | null;
  /** False when the learner's live purposes do not project attendance (G-04). */
  attendancePermitted?: boolean;
  unreadCount: number;
  onNavigate: (path: string) => void;
}

export function ParentHomeStatCards({
  feeSummary,
  feeCurrency,
  feeAvailable,
  feesPermitted = true,
  academicPerformance,
  attendanceSummary,
  attendancePermitted = true,
  unreadCount,
  onNavigate,
}: ParentHomeStatCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }} role="button" tabIndex={0} onClick={() => onNavigate("/parent/child-fees")} onKeyDown={onActivate(() => onNavigate("/parent/child-fees"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Fee Summary</CardTitle>
          <AttachMoneyIcon sx={{ height: 20, width: 20, color: !feeAvailable ? 'text.secondary' : compareExactMoney(feeSummary.balance, "0.00") === 1 ? 'error.main' : 'success.main' }} />
        </CardHeader>
        <CardContent>
          {!feesPermitted ? (<>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>—</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Fees are not shared with you</Box>
          </>) : (<>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatFeeAggregate(feeSummary?.balance ?? "0.00", feeCurrency)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {/* INV-TRUTH-001: a failed fee read is not proof of a zero balance. */}
              {!feeAvailable ? "Fee status unavailable" : compareExactMoney(feeSummary.balance, "0.00") === 0 ? "Fully paid" : "Outstanding balance"}
            </Box>
          </>)}
        </CardContent>
      </Card>

      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }} role="button" tabIndex={0} onClick={() => onNavigate("/parent/child-grades")} onKeyDown={onActivate(() => onNavigate("/parent/child-grades"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Academic Performance</CardTitle>
          <TrendingUpIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          {academicPerformance ? (
            <>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {academicPerformance.average}%
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                {academicPerformance.grade
                  ? `Grade: ${academicPerformance.grade}`
                  : "Term average — no school grading scale available"}
              </Box>
            </>
          ) : (
            <>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>N/A</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>No grades available yet</Box>
            </>
          )}
        </CardContent>
      </Card>

      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }} role="button" tabIndex={0} onClick={() => onNavigate("/parent/child-attendance")} onKeyDown={onActivate(() => onNavigate("/parent/child-attendance"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Attendance</CardTitle>
          <AssignmentTurnedInIcon sx={{ height: 20, width: 20, color: attendanceSummary ? 'success.main' : 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          {!attendancePermitted ? (<>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>—</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Attendance is not shared with you</Box>
          </>) : attendanceSummary ? (<>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceSummary.rate}%</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Present: {attendanceSummary.present} | Absent: {attendanceSummary.absent}
            </Box>
          </>) : (<>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Unavailable</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Attendance could not be loaded</Box>
          </>)}
        </CardContent>
      </Card>

      <Card sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } }} role="button" tabIndex={0} onClick={() => onNavigate("/parent/messages")} onKeyDown={onActivate(() => onNavigate("/parent/messages"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          {/* INV-TRUTH-004: this prop is the capped inbox page, not an all-inbox aggregate. */}
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Unread messages loaded (100 maximum)</CardTitle>
          <ChatIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {unreadCount}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Recent communications</Box>
        </CardContent>
      </Card>
    </Box>
  );
}

/**
 * Parent Home Dashboard - Detail Sections
 * Fee summary detail, academic performance, attendance summary, communications & events
 * Extracted from ParentHome.tsx for file size compliance
 */

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  formatFeeAggregate,
  type FeeCurrencyResolution,
} from "@/lib/fee-currency";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney } from "@/lib/exact-money";

interface FeeSummary {
  totalOwed: string;
  totalPaid: string;
  balance: string;
  invoices: unknown[];
}

interface AcademicPerformance {
  average: number;
  /**
   * The SCHOOL'S band label for the term average, or null when the tenant has
   * no configured scale (or the scale read failed). Null renders as an explicit
   * absence — never as a letter this portal invented (INV-CONTRACT-006).
   */
  grade: string | null;
  termName?: string;
}

interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  rate: number;
}

interface Communication {
  id: string;
  subject?: string;
  channel?: string;
  status?: string;
  created_at: string;
  sender_id?: string;
  profiles?: { full_name?: string };
  [key: string]: unknown;
}

interface UpcomingEvent {
  id: string;
  title?: string;
  start_date: string;
  event_type?: string;
  [key: string]: unknown;
}

interface ParentHomeDetailSectionsProps {
  feeSummary: FeeSummary;
  /**
   * The denomination of the summed fee figures, or the fact that there isn't
   * one. invoices.currency is per row and these totals span every owing
   * invoice, so formatCurrency's `currency = "KES"` default mislabelled both
   * non-KES tenants and cross-currency ledgers.
   */
  feeCurrency: FeeCurrencyResolution;
  academicPerformance: AcademicPerformance | null | undefined;
  attendanceSummary: AttendanceSummary | null;
  recentCommunications: Communication[];
  upcomingEvents: UpcomingEvent[] | null | undefined;
  effectiveChildId: string | null;
  onNavigate: (path: string) => void;
}

export function ParentHomeDetailSections({
  feeSummary,
  feeCurrency,
  academicPerformance,
  attendanceSummary,
  recentCommunications,
  upcomingEvents,
  effectiveChildId,
  onNavigate,
}: ParentHomeDetailSectionsProps) {
  return (
    <>
      {/* Fee Summary Detail */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Fee Summary</CardTitle>
              <CardDescription>Current term fees and payment status</CardDescription>
            </div>
            {feeSummary && compareExactMoney(feeSummary.balance, "0.00") === 1 && (
              <Button onClick={() => onNavigate(`/parent/child-fees?child=${effectiveChildId}`)}>
                Pay Now
              </Button>
            )}
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Fees</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{formatFeeAggregate(feeSummary?.totalOwed ?? 0, feeCurrency)}</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Paid</Box>
              <Box component="span" sx={{ fontWeight: 500, color: 'success.main' }}>{formatFeeAggregate(feeSummary?.totalPaid ?? 0, feeCurrency)}</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1, borderTop: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ fontWeight: 500 }}>Balance Due</Box>
              <Box component="span" sx={{ fontWeight: 700, fontSize: '1.125rem', color: feeSummary && compareExactMoney(feeSummary.balance, "0.00") === 1 ? 'error.main' : 'success.main' }}>
                {formatFeeAggregate(feeSummary?.balance ?? 0, feeCurrency)}
              </Box>
            </Box>
            {feeSummary && feeSummary.invoices.length > 0 && (
              <Button
                variant="outline"
                sx={{ width: '100%', mt: 2 }}
                onClick={() => onNavigate(`/parent/child-fees?child=${effectiveChildId}`)}
              >
                View All Invoices <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
              </Button>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Academic Performance */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle>Academic Performance</CardTitle>
              <CardDescription>Latest report card and grades</CardDescription>
            </div>
            {academicPerformance && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate(`/parent/child-grades?child=${effectiveChildId}`)}
              >
                <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Download Report Card
              </Button>
            )}
          </Box>
        </CardHeader>
        <CardContent>
          {academicPerformance ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Term Average</Box>
                  <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{academicPerformance.average}%</Box>
                </div>
                <Box sx={{ textAlign: 'right' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Grade</Box>
                  {academicPerformance.grade ? (
                    <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{academicPerformance.grade}</Box>
                  ) : (
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', maxWidth: 220 }}>
                      Not available — no school grading scale
                    </Box>
                  )}
                </Box>
              </Box>
              <Button
                variant="outline"
                sx={{ width: '100%' }}
                onClick={() => onNavigate(`/parent/child-grades?child=${effectiveChildId}`)}
              >
                View Detailed Grades <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
              </Button>
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>Grades for this term are not yet available</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Results will be published when ready. You'll receive a notification.</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Attendance Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Summary</CardTitle>
          <CardDescription>This term attendance overview</CardDescription>
        </CardHeader>
        <CardContent>
          {attendanceSummary ? <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ textAlign: 'center', p: 2, borderRadius: '8px', bgcolor: (t) => alpha(t.palette.success.main, 0.1) }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{attendanceSummary.present}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Present</Box>
              </Box>
              <Box sx={{ textAlign: 'center', p: 2, borderRadius: '8px', bgcolor: (t) => alpha(t.palette.error.main, 0.1) }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{attendanceSummary.absent}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Absent</Box>
              </Box>
              <Box sx={{ textAlign: 'center', p: 2, borderRadius: '8px', bgcolor: (t) => alpha(t.palette.warning.main, 0.1) }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{attendanceSummary.late}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Late</Box>
              </Box>
            </Box>
            <Box sx={{ textAlign: 'center' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance Rate</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceSummary.rate}%</Box>
            </Box>
            <Button
              variant="outline"
              sx={{ width: '100%' }}
              onClick={() => onNavigate(`/parent/child-attendance?child=${effectiveChildId}`)}
            >
              View Full Attendance History <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box> : (
            // INV-TRUTH-001: a rejected stats read must not paint a zeroed register.
            <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>Attendance could not be loaded</Box>
          )}
        </CardContent>
      </Card>

      {/* Recent Communications & Upcoming Events */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle>Recent Communications</CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {recentCommunications && recentCommunications.length > 0 ? (
              recentCommunications.slice(0, 5).map((comm) => (
                <Box key={comm.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{comm.subject || "No subject"}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      From: {comm.profiles?.full_name || "School"} • {format(new Date(comm.created_at), "MMM d")}
                    </Box>
                  </Box>
                  <Badge variant={comm.status === "read" ? "secondary" : "default"} sx={{ ml: 1 }}>
                    {comm.status}
                  </Badge>
                </Box>
              ))
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No recent communications</Box>
            )}
            <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => onNavigate("/parent/messages")}>
              View All Messages <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Events</CardTitle>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {upcomingEvents && upcomingEvents.length > 0 ? (
              upcomingEvents.slice(0, 3).map((event) => (
                <Box key={event.id} sx={{ fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>{event.title}</Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {formatDbDate(event.start_date, "MMM d, yyyy")}
                    {event.event_type && ` • ${event.event_type}`}
                  </Box>
                </Box>
              ))
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No upcoming events</Box>
            )}
            <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => onNavigate("/calendar")}>
              View Calendar <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </CardContent>
        </Card>
      </Box>
    </>
  );
}

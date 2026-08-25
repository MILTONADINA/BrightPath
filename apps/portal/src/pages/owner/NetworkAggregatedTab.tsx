/**
 * Aggregated Report tab for Network Analytics.
 *
 * INV-TRUTH-001: every figure here is rendered from a report the backend
 * actually returned. When the read fails, or when no report exists, the tab
 * renders a structurally distinct failure/empty state — never a zero-filled
 * report that reads as a genuine measurement — and the Export button is
 * disabled so a fabricated workbook can never be produced.
 */

import type { ReactNode } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import BusinessIcon from "@mui/icons-material/Business";
import DownloadIcon from "@mui/icons-material/Download";
import PeopleIcon from "@mui/icons-material/People";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { RetryError } from "@/components/common/RetryError";
import { formatCurrency } from "@/lib/utils";
import { MeasuredGpa, MeasuredPercentText } from "@/components/owner/MeasuredMetric";
import { formatDbDate } from "@/lib/db-calendar-date";
import Box from "@mui/material/Box";
import { exactMoneyRatioPercent } from "@/lib/exact-money";

export interface AggregatedReport {
  total_schools: number;
  total_students: number;
  total_revenue: string;
  avg_collection_rate: number;
  /** Denomination of total_revenue/revenue_trend; null when the API omits it. */
  currency?: string | null;
  total_staff: number;
  // null = NOT MEASURED. The endpoint hardcodes avg_attendance_rate: 0 and
  // avg_gpa: 0 (backend/src/owner/owner-aggregated-report.service.ts); the API
  // layer maps those placeholders to null so they cannot pose as network
  // averages of zero attendance and zero GPA (INV-TRUTH-002).
  avg_attendance_rate: number | null;
  avg_gpa: number | null;
  enrollment_trend: Array<{ month: string; count: number }>;
  revenue_trend: Array<{ month: string; amount: string }>;
}

export interface AggregatedTabProps {
  isLoading: boolean;
  aggregatedReport?: AggregatedReport;
  dateRange: { start: string; end: string };
  onExport: () => void;
  /** Set when the aggregated read failed — no figures may be rendered. */
  error?: unknown;
  onRetry?: () => void;
}

const REPORT_ERROR_MESSAGE =
  "The network-wide report could not be loaded, so no figures can be shown. This is NOT a report of zero — retry once you are back online.";

function ReportSummary({
  report,
  dateRange,
  onExport,
}: {
  report: AggregatedReport;
  dateRange: { start: string; end: string };
  onExport: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Network Summary</CardTitle>
            <CardDescription>Aggregated metrics across schools</CardDescription>
          </div>
          <Button variant="outline" onClick={onExport}>
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Export Report
          </Button>
        </Box>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 2 }}>
          <div>
            <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Avg Attendance</Label>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}><MeasuredPercentText value={report.avg_attendance_rate} /></Box>
          </div>
          <div>
            <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Avg GPA</Label>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}><MeasuredGpa value={report.avg_gpa} /></Box>
          </div>
          <div>
            <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Total Staff</Label>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{report.total_staff}</Box>
          </div>
          <div>
            <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Date Range</Label>
            {/* INV-TIME-001: these are yyyy-MM-dd report boundary labels. Parsing
                them as UTC instants shifted both labels for viewers west of UTC. */}
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{formatDbDate(dateRange.start, "MMM d", "")} - {formatDbDate(dateRange.end, "MMM d, yyyy", "")}</Box>
          </div>
        </Box>
      </CardContent>
    </Card>
  );
}

function TrendCard({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: Array<{ month: string; ratio: number; display: string; width: number }>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {rows.map((item, index) => (
            <Box key={index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem' }}>{item.month}</Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: '128px', bgcolor: 'action.hover', borderRadius: '9999px', height: '8px' }}>
                  <Box sx={{ bgcolor: 'primary.main', height: 8, borderRadius: '50%', width: `${item.ratio * 100}%` }} />
                </Box>
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, width: item.width, textAlign: 'right' }}>
                  {item.display}
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}

function ReportBody({ report, dateRange, onExport }: { report: AggregatedReport; dateRange: { start: string; end: string }; onExport: () => void }) {
  const displayRevenue = (amount: unknown) =>
    report.currency ? formatCurrency(amount, report.currency) : "Currency unavailable";
  const stats = [
    { label: "Total Schools", value: String(report.total_schools), icon: <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /> },
    { label: "Total Students", value: String(report.total_students), icon: <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /> },
    { label: "Total Revenue", value: displayRevenue(report.total_revenue), icon: <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /> },
    { label: "Avg Collection Rate", value: `${report.avg_collection_rate}%`, icon: <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /> },
  ];

  return (
    <>
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              {stat.icon}
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
        <TrendCard
          title="Enrollment Trend"
          description="Enrollments over the last 6 months"
          rows={report.enrollment_trend.map((item) => ({
            month: item.month,
            ratio: item.count / (report.total_students || 1),
            display: String(item.count),
            width: 48,
          }))}
        />
        <TrendCard
          title="Revenue Trend"
          description="Revenue over the last 6 months"
          rows={report.revenue_trend.map((item) => ({
            month: item.month,
            ratio:
              (exactMoneyRatioPercent(item.amount, report.total_revenue) ?? 0) /
              100,
            display: displayRevenue(item.amount),
            width: 80,
          }))}
        />
      </Box>

      <ReportSummary report={report} dateRange={dateRange} onExport={onExport} />
    </>
  );
}

export function AggregatedTab({ isLoading, aggregatedReport, dateRange, onExport, error, onRetry }: AggregatedTabProps) {
  let body: ReactNode;
  // Error is checked BEFORE loading: a failed read must never fall through to
  // a rendered figure, whatever any sibling query is doing.
  if (error) {
    body = (
      <RetryError error={REPORT_ERROR_MESSAGE} onRetry={onRetry ?? (() => undefined)} />
    );
  } else if (isLoading) {
    body = (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
        <CircularProgress size={32} />
      </Box>
    );
  } else if (!aggregatedReport) {
    body = (
      <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
        <p>No aggregated report has been generated for this date range.</p>
      </Box>
    );
  } else {
    body = <ReportBody report={aggregatedReport} dateRange={dateRange} onExport={onExport} />;
  }

  return (
    <TabsContent value="aggregated" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {body}
    </TabsContent>
  );
}

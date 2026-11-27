/**
 * Feature 87 US-87.11 staff Reports screen (/portal/tertiary/exams/reports;
 * route registered by another group).
 *
 * Every report shows its scope, source version, denominator and a
 * completeness banner. It is labelled complete only when the backend says so;
 * suppressed small-cohort cells show "Suppressed (small group)". Reports are
 * connected-only (never cached). No export is offered here because the backend
 * exposes no export endpoint for these reports yet.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Container,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  getTertiaryExamReport,
  TERTIARY_REPORT_KINDS,
  type TertiaryExamApiError,
  type TertiaryReportEnvelope,
  type TertiaryReportKind,
} from '@/lib/api/tertiary-exams-results';
import { ConnectedOnlyNotice, useTertiaryExamOnline } from '@/lib/tertiary-exams-cache';
import { ExamEmptyState, ExamErrorAlert, ExamLoadingSkeleton } from './ExamScreenStates';
import { asExamError } from './ExamScreenStates.helpers';
import {
  columnLabel,
  formatReportCell,
  isReportComplete,
  REPORT_KIND_LABEL,
  reportColumns,
} from './report-format';

function ReportHeader({ report }: { report: TertiaryReportEnvelope }) {
  const complete = isReportComplete(report);
  const watermark = report.source_version.watermark;
  return (
    <Stack spacing={1}>
      <Alert
        severity={complete ? 'success' : 'warning'}
        icon={complete ? <TaskAltIcon /> : <WarningAmberIcon />}
        role="status"
      >
        <AlertTitle>{complete ? 'Complete report' : 'Partial report'}</AlertTitle>
        {complete
          ? 'Every source row in scope is included.'
          : 'This report does not include every source row in scope. Do not treat it as complete.'}
      </Alert>
      <Typography variant="body2">
        Scope: whole institution ({report.scope.level}) · Denominator: {report.denominator} · Source as
        of: {watermark ? new Date(watermark).toLocaleString() : 'no source rows'} · Suppression policy
        version {report.source_version.suppression_policy_version} (groups under{' '}
        {report.suppression.min_cohort_size} are suppressed)
      </Typography>
    </Stack>
  );
}

export default function ExamReportsPage() {
  const online = useTertiaryExamOnline();
  const [kind, setKind] = useState<TertiaryReportKind>('registration');
  const [limit, setLimit] = useState(25);
  const [report, setReport] = useState<TertiaryReportEnvelope | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<TertiaryExamApiError | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setReport(null);
    try {
      setReport(await getTertiaryExamReport(kind, limit));
    } catch (e) {
      setError(asExamError(e));
    } finally {
      setLoading(false);
    }
  }, [kind, limit]);

  useEffect(() => {
    if (online) void load();
  }, [online, load]);

  const columns = report ? reportColumns(report.rows) : [];

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1">
            Examination reports
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Exact counts with scope, source version and denominator. Small groups are suppressed.
          </Typography>
        </Box>
        <ConnectedOnlyNotice offline={!online} />
        {online && (
          <>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                select
                label="Report"
                value={kind}
                onChange={(e) => setKind(e.target.value as TertiaryReportKind)}
                size="small"
                sx={{ minWidth: 280 }}
              >
                {TERTIARY_REPORT_KINDS.map((k) => (
                  <MenuItem key={k} value={k}>
                    {REPORT_KIND_LABEL[k]}
                  </MenuItem>
                ))}
              </TextField>
              {kind === 'venue-utilisation' && (
                <TextField
                  select
                  label="Rows per page"
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  size="small"
                  sx={{ minWidth: 140 }}
                >
                  {[25, 50, 100].map((n) => (
                    <MenuItem key={n} value={n}>
                      {n}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Stack>
            {loading && <ExamLoadingSkeleton />}
            {error && <ExamErrorAlert error={error} />}
            {report && (
              <Stack spacing={2} component="section" aria-label={REPORT_KIND_LABEL[report.report_kind] ?? 'Report'}>
                <ReportHeader report={report} />
                {report.rows.length === 0 ? (
                  <ExamEmptyState message="No exams in this period." />
                ) : (
                  <Table size="small" aria-label={REPORT_KIND_LABEL[report.report_kind] ?? 'Report rows'}>
                    <TableHead>
                      <TableRow>
                        {columns.map((c) => (
                          <TableCell key={c} scope="col">
                            {columnLabel(c)}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {report.rows.map((row, i) => (
                        <TableRow key={i}>
                          {columns.map((c) => (
                            <TableCell key={c}>{formatReportCell(row[c])}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Stack>
            )}
          </>
        )}
      </Stack>
    </Container>
  );
}

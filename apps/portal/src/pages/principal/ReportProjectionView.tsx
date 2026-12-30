import { useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  fetchReportProjection,
  reportProjectionTitle,
  type ReportProjectionResponse,
} from '@/lib/api/tenant-isolation-reports';
import { asTenantIsolationError } from '@/lib/api/tenant-isolation-errors';
import { ConsistencyChip } from '@/components/tenant-isolation/ConsistencyChip';
import { CohortTotal } from '@/components/tenant-isolation/CohortTotal';
import { MeanScoreTable } from '@/components/tenant-isolation/MeanScoreTable';
import { AttributedRowsTable, SchoolCountsTable } from '@/components/tenant-isolation/ReportResultTables';
import { EmptyState, LoadingRows, OfflineState, RequestErrorState } from '@/components/tenant-isolation/TenantIsolationStates';

/**
 * Feature 37 US-37.4 / FR-011 / FR-012 (BP-REPORT-VIEW-001): one authorized,
 * bounded report projection from GET /reports/:projection with its
 * consistency chip, cohort statement, source-school attribution and
 * per-currency totals exactly as the server states them. Unknown and
 * unauthorized projections look the same (neutral denial). Live pages carry
 * no totals (FR-010): CohortTotal then says so instead of summing a page.
 */
function resultBody(report: ReportProjectionResponse) {
  const { result } = report;
  if (result.shape === 'MINIMUM_AGGREGATE') {
    return result.schools.length === 0 ? <EmptyState /> : <SchoolCountsTable schools={result.schools} />;
  }
  if (result.rows.length === 0) return <EmptyState />;
  if (report.projection === 'assessment-mean-scores') return <MeanScoreTable rows={result.rows} />;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {result.shape === 'NETWORK' && <SchoolCountsTable schools={result.schools} />}
      <AttributedRowsTable rows={result.rows} />
    </Box>
  );
}

/** `named` is for a page that is one report itself (FR-023, /hod/mean-scores). */
export default function ReportProjectionView({ named }: { named?: string } = {}) {
  const params = useParams<{ projection: string }>();
  const projection = named ?? params.projection ?? '';
  const online = useOnlineStatus();
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const cursor = cursors[cursors.length - 1];
  const query = useQuery({
    queryKey: ['tenant-isolation-report', projection, cursor],
    queryFn: () => fetchReportProjection(projection, { cursor, limit: 25 }),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const report = query.data ?? null;
  const error = query.error ? asTenantIsolationError(query.error) : null;
  const restart = () => {
    setCursors([null]);
    void query.refetch();
  };
  const nextCursor = report?.meta.nextCursor ?? null;
  const capped = report?.consistency.labels?.includes('CAPPED') ? (report.meta.limit ?? null) : null;

  let body: ReactNode;
  if (!online) body = <OfflineState />;
  else if (error) body = <RequestErrorState error={error} onAction={restart} />;
  else if (query.isLoading || !report) body = <LoadingRows />;
  else
    body = (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <ConsistencyChip kind="report" consistency={report.consistency} cappedAt={capped} />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Version {report.version} (rules {report.rule_version})
          </Typography>
        </Box>
        <CohortTotal
          cohort={report.cohort}
          asOf={report.consistency.as_of}
          totals={report.result.shape === 'NETWORK' ? report.result.totals : null}
        />
        {resultBody(report)}
        {report.result.shape === 'NETWORK_PAGE' && (
          <Box component="nav" aria-label="Report pages" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Button
              variant="outlined"
              size="small"
              aria-disabled={cursors.length === 1 || query.isFetching}
              onClick={() => { if (cursors.length > 1 && !query.isFetching) setCursors((s) => s.slice(0, -1)); }}
            >
              Previous page
            </Button>
            <Button
              variant="outlined"
              size="small"
              aria-disabled={!report.meta.hasMore || !nextCursor || query.isFetching}
              onClick={() => { if (report.meta.hasMore && nextCursor && !query.isFetching) setCursors((s) => [...s, nextCursor]); }}
            >
              Next page
            </Button>
            <Typography variant="body2" aria-live="polite" sx={{ color: 'text.secondary' }}>
              {query.isFetching ? 'Loading page...' : `Page ${cursors.length}`}
            </Typography>
          </Box>
        )}
      </Box>
    );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
          Report: {reportProjectionTitle(projection)}
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          Only records you are authorized to see. Every figure names its cohort, currency and time.
        </Typography>
      </Box>
      <Paper variant="outlined" sx={{ p: 2 }}>
        {body}
      </Paper>
    </Box>
  );
}

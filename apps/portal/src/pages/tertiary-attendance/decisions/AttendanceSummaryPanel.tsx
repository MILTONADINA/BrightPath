/**
 * US-86.1 attendance summary: numerator and denominator with completeness,
 * never a bare percentage and never an eligibility verdict. A zero
 * denominator reads "Not yet measurable".
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import PendingOutlined from '@mui/icons-material/PendingOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {
  fetchTertiaryProjection,
  type TertiaryProjection,
} from '@/lib/api/tertiary-attendance-decisions-api';
import {
  TERTIARY_QUERY_OPTIONS,
  tertiaryKeys,
  type TertiaryDecisionContext,
} from './decision-context';
import { PanelEmpty, PanelError, PanelSkeleton } from './TertiaryPanelStates';

export const NOT_YET_MEASURABLE = 'Not yet measurable';
export const POLICY_MISSING_TEXT =
  'No approved eligibility rule applies. This attendance creates no eligibility decision, warning or bar.';

export function humanStatus(status: string): string {
  const words = status.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Unknown';
}

/** "12 of 14 sessions recorded" style text; never a percentage. */
export function countOfText(count: number, denominator: number): string {
  return `${count} of ${denominator} ${denominator === 1 ? 'session' : 'sessions'} recorded`;
}

export function completenessText(projection: TertiaryProjection): string {
  if (projection.denominator === 0) return NOT_YET_MEASURABLE;
  return projection.is_complete
    ? `${projection.denominator} sessions recorded. All sessions in this cohort are committed.`
    : `${projection.denominator} sessions recorded so far. Some sessions in this cohort are still open, so this is not complete.`;
}

export function AttendanceSummaryView({ projection }: { projection: TertiaryProjection }) {
  const rows = Object.entries(projection.status_counts).sort(([a], [b]) => a.localeCompare(b));
  return (
    <Stack spacing={2}>
      {projection.signal === 'policy_missing' && (
        <Alert severity="info" icon={<InfoOutlined />} data-testid="policy-missing">
          {POLICY_MISSING_TEXT}
        </Alert>
      )}
      <Stack direction="row" spacing={1} alignItems="center" data-testid="completeness">
        {projection.denominator > 0 && projection.is_complete ? (
          <CheckCircleOutline color="success" aria-hidden />
        ) : (
          <PendingOutlined color="warning" aria-hidden />
        )}
        <Typography variant="body1">{completenessText(projection)}</Typography>
      </Stack>
      {projection.denominator === 0 ? (
        <PanelEmpty
          text={NOT_YET_MEASURABLE}
          hint="No committed attendance exists for this learner in this cohort yet."
        />
      ) : (
        <Table size="small" aria-label="Recorded attendance by status">
          <caption>
            Counts of committed sessions. No share or rate is shown, and none creates a decision.
          </caption>
          <TableHead>
            <TableRow>
              <TableCell component="th" scope="col">Status</TableCell>
              <TableCell component="th" scope="col">Sessions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map(([status, count]) => (
              <TableRow key={status}>
                <TableCell component="th" scope="row">{humanStatus(status)}</TableCell>
                <TableCell>{countOfText(count, projection.denominator)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Typography variant="caption" color="text.secondary">
        Projection version {projection.projection_version.slice(0, 12)}
      </Typography>
    </Stack>
  );
}

export function AttendanceSummaryPanel({ context }: { context: TertiaryDecisionContext }) {
  const ready = Boolean(context.learnerId && context.cohortId);
  const query = useQuery({
    queryKey: tertiaryKeys.projection(context.learnerId, context.cohortId),
    queryFn: () =>
      fetchTertiaryProjection({ learnerId: context.learnerId, cohortId: context.cohortId }),
    enabled: ready,
    ...TERTIARY_QUERY_OPTIONS,
  });

  return (
    <Box component="section" aria-labelledby="tertiary-summary-heading">
      <Typography id="tertiary-summary-heading" variant="h6" component="h2" gutterBottom>
        Attendance summary
      </Typography>
      {!ready ? (
        <PanelEmpty text="Choose a learner and cohort" hint="Enter both IDs above, then select Show records." />
      ) : query.isPending ? (
        <PanelSkeleton label="attendance summary" />
      ) : query.isError ? (
        <PanelError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <AttendanceSummaryView projection={query.data} />
      )}
    </Box>
  );
}

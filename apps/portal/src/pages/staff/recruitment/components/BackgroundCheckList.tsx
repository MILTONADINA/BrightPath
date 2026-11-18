/**
 * US-32.3 background and reference checks. A disputed, upheld or unverified
 * source is flagged and shown as excluded from decisions; only the backend's
 * `usable_for_decision` decides that. Recording a dispute is idempotent.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { disputeCheck, listChecks, type CheckItem } from '@/lib/api/recruitment';
import { RecruitmentErrorAlert, RecruitmentStatusGate } from './RecruitmentStatus';
import { useRecruitmentAction } from './useRecruitmentIntent';

const DISPUTE_LABEL: Record<CheckItem['dispute_state'], string> = {
  none: 'No dispute',
  open: 'Disputed',
  upheld: 'Dispute upheld',
  resolved_allowed: 'Dispute resolved',
};

export function BackgroundCheckList({ applicationId }: { applicationId: string }) {
  const queryClient = useQueryClient();
  const checks = useQuery({
    queryKey: ['recruitment', 'checks', applicationId],
    queryFn: () => listChecks(applicationId, { limit: 100 }),
  });
  const action = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment'] }));
  const rows = checks.data?.data ?? [];

  return (
    <Paper sx={{ p: 2 }} aria-label="Background checks">
      <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Background and reference checks</Typography>
      {action.error !== null && <RecruitmentErrorAlert error={action.error} />}
      <RecruitmentStatusGate
        loading={checks.isLoading}
        error={checks.error}
        empty={rows.length === 0}
        emptyText="No checks recorded."
        onRetry={() => { void checks.refetch(); }}
      >
        <Table size="small" aria-label="Checks">
          <TableHead>
            <TableRow>
              <TableCell>Kind</TableCell>
              <TableCell>Source</TableCell>
              <TableCell>Dispute</TableCell>
              <TableCell>May inform a decision</TableCell>
              <TableCell>Applicant dispute</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((check) => (
              <TableRow key={check.id}>
                <TableCell>{check.kind}</TableCell>
                <TableCell>{check.verified_source ? check.source_ref : `${check.source_ref} (unverified)`}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={check.dispute_state === 'open' || check.dispute_state === 'upheld' ? 'warning' : 'default'}
                    label={DISPUTE_LABEL[check.dispute_state]}
                  />
                </TableCell>
                <TableCell>{check.usable_for_decision ? 'Yes' : 'No – excluded from decisions'}</TableCell>
                <TableCell>
                  {check.dispute_state === 'none' && (
                    <Button
                      size="small"
                      disabled={action.busy !== null}
                      onClick={() => {
                        void action.run(`dispute:${check.id}`, (intent) => disputeCheck(applicationId, check.id, intent));
                      }}
                    >
                      Record dispute
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {checks.data?.has_more && (
          <Typography variant="body2" sx={{ mt: 1 }}>Showing the first 100 checks.</Typography>
        )}
      </RecruitmentStatusGate>
    </Paper>
  );
}

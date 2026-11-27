/**
 * US-32.4 appeals and corrections for one decision. Each entry appends to the
 * record; the original decision and its evidence are retained.
 */
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { listAppeals } from '@/lib/api/recruitment';
import { RecruitmentStatusGate } from './RecruitmentStatus';

export function AppealsList({ decisionId }: { decisionId: string }) {
  const appeals = useQuery({
    queryKey: ['recruitment', 'appeals', decisionId],
    queryFn: () => listAppeals(decisionId, { limit: 100 }),
  });
  const rows = appeals.data?.data ?? [];
  return (
    <Paper sx={{ p: 2 }} aria-label="Appeals and corrections">
      <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Appeals and corrections</Typography>
      <RecruitmentStatusGate
        loading={appeals.isLoading}
        error={appeals.error}
        empty={rows.length === 0}
        emptyText="No appeal or correction has been recorded."
        onRetry={() => { void appeals.refetch(); }}
      >
        <Box component="ul" sx={{ m: 0, pl: 3, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {rows.map((appeal) => (
            <li key={appeal.id}>
              <Chip size="small" label={appeal.kind} sx={{ mr: 1 }} />
              {appeal.statement}
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {new Date(appeal.recorded_at).toLocaleString()} ·
                {appeal.original_retained ? ' original decision retained' : ' original decision not confirmed'}
              </Typography>
            </li>
          ))}
        </Box>
      </RecruitmentStatusGate>
    </Paper>
  );
}

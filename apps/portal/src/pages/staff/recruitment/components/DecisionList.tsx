/** FR-022: a decision is chosen from the application's decisions. */
import { useQuery } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { listDecisions } from '@/lib/api/recruitment';
import { CursorPager } from './CursorPager';
import { RecruitmentStatusGate } from './RecruitmentStatus';
import { useCursorStack } from './useCursorStack';

interface Props {
  applicationId: string;
  onSelect: (decisionId: string) => void;
}

export function DecisionList({ applicationId, onSelect }: Props) {
  const pages = useCursorStack();
  const list = useQuery({
    queryKey: ['recruitment', 'decisions', applicationId, pages.after ?? null],
    queryFn: () => listDecisions(applicationId, { after: pages.after, limit: 25 }),
  });
  const rows = list.data?.data ?? [];
  return (
    <Paper sx={{ p: 2 }} aria-label="Recorded decisions">
      <Typography component="h2" variant="h6">Recorded decisions</Typography>
      <RecruitmentStatusGate
        loading={list.isLoading}
        error={list.error}
        empty={rows.length === 0}
        emptyText="No decision recorded for this application."
        onRetry={() => { void list.refetch(); }}
      >
        <List dense>
          {rows.map((row) => (
            <ListItem key={row.id} sx={{ gap: 2, flexWrap: 'wrap' }}>
              <Typography>{row.outcome}: {row.reasons.join('; ')}</Typography>
              <Button
                sx={{ minHeight: 48 }}
                onClick={() => onSelect(row.id)}
                aria-label={`Show appeals for the ${row.outcome} decision: ${row.reasons.join('; ')}`}
              >
                Show appeals
              </Button>
            </ListItem>
          ))}
        </List>
        <CursorPager
          pageNumber={pages.pageNumber}
          hasMore={Boolean(list.data?.has_more)}
          onPrevious={pages.previous}
          onNext={() => pages.next(list.data?.next_after ?? null)}
        />
      </RecruitmentStatusGate>
    </Paper>
  );
}

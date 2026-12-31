import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { ErrorState } from '@/components/shared/ErrorState';
import { usePendingTheses, useThesisSubmissions } from '@/hooks/useUniversity';
import { formatDbDate } from '@/lib/db-calendar-date';
import { isRefusal } from './refusal';

export const THESIS_REFUSED = 'You cannot see theses. Your school has not granted you the thesis read.';

interface ListProps {
  title: string;
  empty: string;
  query: ReturnType<typeof useThesisSubmissions>;
}

/** One keyset list of theses; a failed read is never shown as none. */
function ThesisList({ title, empty, query }: ListProps) {
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  let body;
  if (query.isLoading) body = <CircularProgress size={24} />;
  else if (query.error && items.length === 0)
    body = <ErrorState error={query.error} title={`${title} unavailable`} retry={() => void query.refetch()} />;
  else if (items.length === 0) body = <Typography color="text.secondary">{empty}</Typography>;
  else
    body = (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {items.map((thesis) => (
          <Box key={thesis.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Box>
              <Typography fontWeight={500}>{thesis.title}</Typography>
              <Typography variant="body2" color="text.secondary">
                {thesis.students.first_name} {thesis.students.last_name} • Submitted: {formatDbDate(thesis.submission_date, 'PP')}
              </Typography>
            </Box>
            <Chip size="small" label={thesis.status.replace('_', ' ')} />
          </Box>
        ))}
        {query.isFetchNextPageError && <Alert severity="error">Could not load more. Try again.</Alert>}
        {query.hasNextPage && (
          <Button sx={{ alignSelf: 'center' }} disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            Show more
          </Button>
        )}
      </Box>
    );
  return (
    <Card sx={{ mb: 2 }}>
      <CardHeader title={title} />
      <CardContent>{body}</CardContent>
    </Card>
  );
}

export function DVCThesisPanel({ tenantId }: { tenantId?: string }) {
  const all = useThesisSubmissions(tenantId);
  const pending = usePendingTheses(tenantId);
  if (isRefusal(all.error)) return <Alert severity="info">{THESIS_REFUSED}</Alert>;
  return (
    <>
      <ThesisList title="Theses with no result" empty="No thesis is waiting for a result" query={pending} />
      <ThesisList title="Thesis Submissions" empty="No thesis submissions found" query={all} />
    </>
  );
}

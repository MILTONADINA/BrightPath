/**
 * FR-022 — the assessments of the signed-in teacher's own assignments, the way
 * into grade entry without a carried identifier. The server decides the list.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { ErrorState } from '@/components/shared/ErrorState';
import { listDraftAssessments, type DraftAssessment } from '@/lib/api/academic-publication/grade-drafts';

export function DraftAssessmentList({ onOpen }: { onOpen: (assessment: DraftAssessment) => void }) {
  const query = useInfiniteQuery({
    queryKey: ['academic-publication', 'draft-assessments'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => listDraftAssessments(pageParam),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  // Pending covers a read paused offline: never claim there is nothing then.
  if (query.isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
        <CircularProgress size={24} aria-label="Loading your assessments" />
      </Box>
    );
  }
  if (query.error) {
    return (
      <ErrorState
        error={query.error}
        title="Your assessments could not be loaded"
        retry={() => void query.refetch()}
      />
    );
  }

  const items = query.data.pages.flatMap((page) => page.items);

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography component="h2" variant="h6">
        Your assessments
      </Typography>
      {items.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          No assessment is assigned to you.
        </Typography>
      ) : (
        <List dense aria-label="Your assessments">
          {items.map((item) => (
            <ListItem
              key={item.id}
              divider
              secondaryAction={
                <Button variant="outlined" sx={{ minHeight: 48 }} onClick={() => onOpen(item)} aria-label={`Open ${item.name}`}>
                  Open
                </Button>
              }
            >
              <ListItemText
                primary={item.name}
                secondary={`${item.subject_name} · ${item.class_name}${item.max_value ? ` · out of ${item.max_value}` : ''}`}
              />
            </ListItem>
          ))}
        </List>
      )}
      {query.hasNextPage && (
        <Button size="small" onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          Load more
        </Button>
      )}
    </Paper>
  );
}

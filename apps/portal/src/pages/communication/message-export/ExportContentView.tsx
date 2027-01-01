/** The requester reads an approved export; withdrawn messages show no words. */
import { Alert, Button, List, ListItem, ListItemText } from '@mui/material';
import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchExportContent } from '@/lib/api/comm-message-export';

export function ExportContentView({ id, school }: { id: string; school: string }) {
  const query = useInfiniteQuery({
    queryKey: ['comm-message-export-content', school, id],
    queryFn: ({ pageParam }) => fetchExportContent(id, school, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
    // Read again every time: a message can be withdrawn at any moment.
    gcTime: 0,
    staleTime: 0,
  });
  if (query.isError) return <Alert severity="error">The export could not be read.</Alert>;
  const first = query.data?.pages[0];
  return (
    <>
      {first?.completeness === 'PARTIAL' ? (
        <Alert severity="warning">Partial: the conversation has more messages than one export holds.</Alert>
      ) : null}
      <List aria-label="Exported messages">
        {query.data?.pages.flatMap((page) =>
          page.items.map((item) => (
            <ListItem key={item.id}>
              <ListItemText
                primary={item.withheld ? 'Withdrawn or changed: not shown' : item.content}
                secondary={item.written_at ? new Date(item.written_at).toLocaleString() : undefined}
              />
            </ListItem>
          )),
        )}
      </List>
      {query.hasNextPage ? <Button onClick={() => void query.fetchNextPage()}>More messages</Button> : null}
    </>
  );
}

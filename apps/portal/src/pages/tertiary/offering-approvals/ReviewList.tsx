/** A keyset list of items that await a second person. */
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import type { KeysetPage } from '@/lib/api/tertiary-offering-section-mappings';

interface Props<T> {
  queryKey: readonly string[];
  load: (cursor: string | null) => Promise<KeysetPage<T>>;
  act: (item: T) => Promise<void>;
  title: (item: T) => string;
  action: string;
  empty: string;
  /** A sentence instead of the button, when this person may not act. */
  blocked?: (item: T) => string | null;
}

export function ReviewList<T extends { id: string }>(props: Props<T>) {
  const client = useQueryClient();
  const list = useInfiniteQuery({
    queryKey: props.queryKey,
    queryFn: ({ pageParam }) => props.load(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
  const write = useMutation({
    mutationFn: props.act,
    onSettled: () => client.invalidateQueries({ queryKey: props.queryKey }),
  });

  if (list.isError) return <ReadFailure error={list.error} onRetry={() => void list.refetch()} />;
  if (list.isPending) return <Typography role="status">Loading</Typography>;
  const items = list.data.pages.flatMap((each) => each.items);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <WriteFailure error={write.error} />
      {items.length === 0 && <Typography>{props.empty}</Typography>}
      {items.map((item) => {
        const blocked = props.blocked?.(item);
        return (
          <Card key={item.id} variant="outlined">
            <CardContent sx={{ display: 'grid', gap: 1 }}>
              <Typography variant="h6" component="h3">{props.title(item)}</Typography>
              {blocked ? (
                <Typography variant="body2">{blocked}</Typography>
              ) : (
                <Button
                  variant="outlined"
                  disabled={write.isPending}
                  aria-label={`${props.action}: ${props.title(item)}`}
                  onClick={() => write.mutate(item)}
                  sx={{ minHeight: 48, justifySelf: 'start' }}
                >
                  {props.action}
                </Button>
              )}
            </CardContent>
          </Card>
        );
      })}
      {list.hasNextPage && (
        <Button onClick={() => void list.fetchNextPage()} sx={{ minHeight: 48, justifySelf: 'start' }}>
          Load more
        </Button>
      )}
    </Box>
  );
}

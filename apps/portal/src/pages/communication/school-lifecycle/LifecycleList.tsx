/** A paged school list. A failed read is never shown as an empty list (INV-TRUTH-001). */
import { type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, List, ListItem, Stack, Typography } from '@mui/material';
import { isReleaseDisabled, type SchoolPage } from '@/lib/api/communication/school-lifecycle';
import { KeysetPager } from './KeysetPager';
import { useCursorPages } from './useCursorPages';

interface Props<T extends { id: string }> {
  title: string;
  empty: string;
  queryKey: readonly unknown[];
  load: (after?: string) => Promise<SchoolPage<T>>;
  render: (item: T) => ReactNode;
}

export function LifecycleList<T extends { id: string }>({
  title,
  empty,
  queryKey,
  load,
  render,
}: Props<T>) {
  const pages = useCursorPages();
  const query = useQuery({
    queryKey: [...queryKey, pages.after ?? 'first'],
    queryFn: () => load(pages.after),
    retry: false,
  });
  return (
    <Stack spacing={1} component="section" aria-label={title}>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      {query.isPending && <Typography role="status">Loading…</Typography>}
      {query.isError && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button sx={{ minHeight: 48 }} onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        >
          {isReleaseDisabled(query.error)
            ? 'This is not available in your school’s release.'
            : 'Could not load. Try again.'}
        </Alert>
      )}
      {query.data && !query.isError && (
        <>
          {pages.atStart && query.data.items.length === 0 && <Typography>{empty}</Typography>}
          <List>
            {query.data.items.map((item) => (
              <ListItem key={item.id} disableGutters divider>
                {render(item)}
              </ListItem>
            ))}
          </List>
          <KeysetPager
            previousLabel="Previous"
            nextLabel="Next"
            atStart={pages.atStart}
            nextCursor={query.data.next_cursor}
            onPrevious={pages.previous}
            onNext={pages.next}
          />
        </>
      )}
    </Stack>
  );
}

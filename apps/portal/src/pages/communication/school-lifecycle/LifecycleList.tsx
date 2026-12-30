/** A paged school list. A failed read is never shown as an empty list (INV-TRUTH-001). */
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, List, ListItem, Stack, Typography } from '@mui/material';
import { isReleaseDisabled, type SchoolPage } from '@/lib/api/communication/school-lifecycle';

interface Props<T extends { id: string }> {
  title: string;
  empty: string;
  queryKey: readonly unknown[];
  load: (page: number) => Promise<SchoolPage<T>>;
  render: (item: T) => ReactNode;
}

export function LifecycleList<T extends { id: string }>({ title, empty, queryKey, load, render }: Props<T>) {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: [...queryKey, page], queryFn: () => load(page), retry: false });
  return (
    <Stack spacing={1} component="section" aria-label={title}>
      <Typography variant="h6" component="h2">{title}</Typography>
      {query.isPending && <Typography role="status">Loading…</Typography>}
      {query.isError && (
        <Alert severity="error" role="alert" action={<Button sx={{ minHeight: 48 }} onClick={() => void query.refetch()}>Retry</Button>}>
          {isReleaseDisabled(query.error) ? 'This is not available in your school’s release.' : 'Could not load. Try again.'}
        </Alert>
      )}
      {query.data && !query.isError && (
        <>
          {query.data.total === 0 && <Typography>{empty}</Typography>}
          <List>{query.data.items.map((item) => <ListItem key={item.id} disableGutters divider>{render(item)}</ListItem>)}</List>
          {query.data.total > query.data.limit && (
            <Stack direction="row" spacing={1}>
              <Button sx={{ minHeight: 48 }} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <Button sx={{ minHeight: 48 }} disabled={page * query.data.limit >= query.data.total} onClick={() => setPage(page + 1)}>Next</Button>
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}

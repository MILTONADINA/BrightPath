import type { ReactNode } from 'react';
import { Alert, Button, Skeleton, Stack, Typography } from '@mui/material';
import type { PagedList } from './usePagedList';

const touch = { minHeight: 48 };

/** Loading, failed, refused, empty and populated are five different answers. */
export function PagedSection<T>({
  title,
  list,
  empty,
  renderRow,
}: {
  title: string;
  list: PagedList<T>;
  empty: string;
  renderRow: (row: T) => ReactNode;
}) {
  const unavailable = list.error?.code?.startsWith('RELEASE');
  return (
    <Stack spacing={1} component="section" aria-label={title}>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      {list.status === 'loading' && <Skeleton aria-label={`Loading ${title}`} />}
      {list.status === 'denied' && (
        <Alert severity="warning" role="alert">
          {unavailable
            ? "This is not available in your school's release."
            : 'You do not have access to this.'}
        </Alert>
      )}
      {list.status === 'error' && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button sx={touch} onClick={list.reload}>
              Retry
            </Button>
          }
        >
          Could not load. Try again.
        </Alert>
      )}
      {list.status === 'ready' && list.data && (
        <>
          {list.data.rows.length === 0 && <Typography>{empty}</Typography>}
          {list.data.rows.map(renderRow)}
          <Stack direction="row" spacing={1}>
            {!list.atStart && (
              <Button sx={touch} onClick={list.firstPage}>
                First page
              </Button>
            )}
            {list.data.next && (
              <Button sx={touch} onClick={list.nextPage}>
                Next page
              </Button>
            )}
          </Stack>
        </>
      )}
    </Stack>
  );
}

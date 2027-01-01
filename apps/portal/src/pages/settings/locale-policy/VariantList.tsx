import { useState, type ReactNode } from 'react';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import type { LocalePolicyPage } from '@/lib/api/locale-policy';
import { useCurrentRead, useOnlinePeriod } from './degradedRules';
import { variantError } from './schemaVariantsApi';

/** SV-9: the school list also says which type it was read for. */
type ListPage<T> = LocalePolicyPage<T> & { institution_type?: string | null };

interface Props<T> {
  title: string;
  empty: string | ((page: ListPage<T>) => string);
  load: (after?: string) => Promise<ListPage<T>>;
  children: (row: T) => ReactNode;
  /** The record owner the list was read for: one owner's page is never another's. */
  scope?: string;
}

export default function VariantList<T extends { id: string }>({ title, empty, load, children, scope }: Props<T>) {
  const connection = useOnlinePeriod();
  const [after, setAfter] = useState<string>();
  const { query, current } = useCurrentRead(connection,
    ['schema-variants', title, scope, connection.period, after], () => load(after), true);
  const page = current ? query.data : undefined;
  const next = page?.meta.nextCursor;
  return (
    <Stack component="section" spacing={2} aria-label={title}>
      <Typography variant="h5" component="h2">{title}</Typography>
      {!connection.online ? <Alert severity="warning">Connect to the internet to see this list.</Alert>
        : query.isError ? <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Try again</Button>}>
          {variantError(query.error, 'Could not load. Try again.')}
        </Alert>
        : !page ? <Typography role="status">Loading {title.toLowerCase()}…</Typography>
        : !page.data.length ? <Typography role="status">{after ? 'No more entries.' : typeof empty === 'string' ? empty : empty(page)}</Typography>
        : page.data.map(row => <Paper variant="outlined" key={row.id} sx={{ p: 2, overflowWrap: 'anywhere' }}>
          {children(row)}
        </Paper>)}
      <Stack direction="row" spacing={1}>
        {after && <Button onClick={() => setAfter(undefined)}>First page</Button>}
        {next && <Button onClick={() => setAfter(next)}>Next page</Button>}
        {page && <Button onClick={() => void query.refetch()} disabled={query.isFetching}>Refresh</Button>}
      </Stack>
    </Stack>
  );
}

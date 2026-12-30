import { useState, type ReactNode } from 'react';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import type { LocalePolicyPage } from '@/lib/api/locale-policy';
import { useCurrentRead, useOnlinePeriod } from './degradedRules';
import { variantError } from './schemaVariantsApi';

interface Props<T> {
  title: string;
  empty: string;
  load: (after?: string) => Promise<LocalePolicyPage<T>>;
  children: (row: T) => ReactNode;
}

export default function VariantList<T extends { id: string }>({ title, empty, load, children }: Props<T>) {
  const connection = useOnlinePeriod();
  const [after, setAfter] = useState<string>();
  const { query, current } = useCurrentRead(connection,
    ['schema-variants', title, connection.period, after], () => load(after), true);
  const page = current ? query.data : undefined;
  const next = page?.meta.nextCursor;
  return (
    <Stack component="section" spacing={2} aria-label={title}>
      <Typography variant="h5" component="h2">{title}</Typography>
      {!connection.online ? <Alert severity="warning">Connect to the internet to see this list.</Alert>
        : query.isError ? <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Try again</Button>}>
          {variantError(query.error, `We could not load ${title.toLowerCase()}.`)}
        </Alert>
        : !page ? <Typography role="status">Loading {title.toLowerCase()}…</Typography>
        : !page.data.length ? <Typography role="status">{after ? 'No more entries.' : empty}</Typography>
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

import type { ReactNode } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { isOwnRecordRefused } from './ownRecordError';
import { useOwnRecordPages } from './useOwnRecordPages';

export interface Column<T> {
  label: string;
  value: (row: T) => ReactNode;
}

interface Props<T> {
  title: string;
  path: string;
  empty: string;
  columns: ReadonlyArray<Column<T>>;
}

export function RecordSection<T extends { id: string }>({ title, path, empty, columns }: Props<T>) {
  const { query, items } = useOwnRecordPages<T>(path);

  let body: ReactNode;
  if (query.isLoading) body = <CircularProgress aria-label={`Loading ${title.toLowerCase()}`} />;
  else if (query.isError && isOwnRecordRefused(query.error)) {
    body = <Alert severity="info">These records are not available to you.</Alert>;
  } else if (query.isError) {
    body = (
      <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
        {title} could not be loaded.
      </Alert>
    );
  } else if (items.length === 0) body = <Typography>{empty}</Typography>;
  else {
    body = (
      <>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label={title}>
            <TableHead>
              <TableRow>
                {columns.map((column) => <TableCell key={column.label}>{column.label}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  {columns.map((column) => <TableCell key={column.label}>{column.value(row)}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {query.hasNextPage && (
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage} sx={{ alignSelf: 'flex-start' }}>
            Load more {title.toLowerCase()}
          </Button>
        )}
      </>
    );
  }

  return (
    <Box component="section" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="h6" component="h2">{title}</Typography>
      {body}
    </Box>
  );
}

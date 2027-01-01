/**
 * Feature 27 FR-012 (J166): platform operators list, add and end offline
 * boundary rows. The compiled release profile still bounds every read.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  BOUNDARY_SURFACES,
  createBoundary,
  endBoundary,
  fetchBoundaryPage,
} from '@/lib/api/offline-boundaries';
import { BoundaryForm, type BoundaryField } from './BoundaryForm';

const FIELDS: BoundaryField[] = [
  { name: 'profile_id', label: 'Release profile', max: 128 },
  { name: 'surface', label: 'Surface', options: BOUNDARY_SURFACES },
  { name: 'journey_id', label: 'Journey', max: 128 },
  { name: 'catalogue_operation_id', label: 'Operation', max: 160 },
  { name: 'custody_class', label: 'Custody class', max: 64 },
  { name: 'retention_rule', label: 'Retention rule', max: 256 },
  { name: 'purge_rule', label: 'Purge rule', max: 256 },
  { name: 'effective_from', label: 'Effective from', type: 'datetime-local' },
  { name: 'effective_to', label: 'Effective to (optional)', type: 'datetime-local', optional: true },
];

const END_FIELDS: BoundaryField[] = [{ name: 'effective_to', label: 'Ends at', type: 'datetime-local' }];

const instant = (local: string) => new Date(local).toISOString();
const shown = (iso: string) => new Date(iso).toLocaleString();

export default function OfflineBoundariesPage() {
  const [ending, setEnding] = useState<string | null>(null);
  const list = useInfiniteQuery({
    queryKey: ['offline-boundaries'],
    queryFn: ({ pageParam }) => fetchBoundaryPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
  const reload = () => void list.refetch();
  const rows = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Stack spacing={2} sx={{ p: 2, maxWidth: 720 }}>
      <Typography component="h1" variant="h5">Offline boundaries</Typography>
      <Typography component="h2" variant="h6">Add a boundary</Typography>
      <BoundaryForm
        label="Add boundary"
        fields={FIELDS}
        submit={(v) =>
          createBoundary({
            profile_id: v.profile_id ?? '',
            surface: v.surface ?? '',
            journey_id: v.journey_id ?? '',
            catalogue_operation_id: v.catalogue_operation_id ?? '',
            custody_class: v.custody_class ?? '',
            retention_rule: v.retention_rule ?? '',
            purge_rule: v.purge_rule ?? '',
            effective_from: instant(v.effective_from ?? ''),
            ...(v.effective_to ? { effective_to: instant(v.effective_to) } : {}),
          })
        }
        onSettled={reload}
      />
      <Typography component="h2" variant="h6">Rows</Typography>
      {list.isLoading && <CircularProgress aria-label="Loading" />}
      {list.isError && (
        <Alert severity="error" role="alert" action={<Button sx={{ minHeight: 48 }} onClick={reload}>Retry</Button>}>
          Could not load. Try again.
        </Alert>
      )}
      {list.data && !list.isError && rows.length === 0 && <Typography>No boundary rows yet.</Typography>}
      {rows.map((row) => (
        <Card key={row.id} variant="outlined">
          <CardContent>
            <Typography component="h3" variant="subtitle1">
              {row.surface}: {row.journey_id}
            </Typography>
            <Typography variant="body2">
              {row.catalogue_operation_id}, profile {row.profile_id}, custody {row.custody_class}
            </Typography>
            <Typography variant="body2">Retention: {row.retention_rule}. Purge: {row.purge_rule}</Typography>
            <Typography variant="body2">
              From {shown(row.effective_from)}{row.effective_to ? ` to ${shown(row.effective_to)}` : ', open'}
            </Typography>
            {!row.effective_to && ending !== row.id && (
              <Button sx={{ minHeight: 48 }} onClick={() => setEnding(row.id)}>End</Button>
            )}
            {!row.effective_to && ending === row.id && (
              <BoundaryForm
                label="Confirm end"
                fields={END_FIELDS}
                submit={(v) => endBoundary(row.id, instant(v.effective_to ?? ''))}
                onSettled={reload}
              />
            )}
          </CardContent>
        </Card>
      ))}
      {list.hasNextPage && (
        <Button sx={{ minHeight: 48 }} disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          Load more
        </Button>
      )}
    </Stack>
  );
}

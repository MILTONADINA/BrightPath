/** One kind of catalogue entry: paged by the server's cursor, activate and retire. */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PauseCircleIcon from '@mui/icons-material/PauseCircle';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  listPlanCatalogue, planCatalogueErrorCode, setPlanCatalogueEntryActive,
  type PlanCatalogueEntry, type PlanCatalogueKind,
} from '@/lib/api/platform/plan-catalogue-api';

const TARGET = { minHeight: 48, minWidth: 48 } as const;

const nameOf = (entry: PlanCatalogueEntry): string =>
  entry.name ?? (entry.rule_type ?? 'rule').replace(/_/g, ' ');

export function EntryList({ kind, version }: { kind: PlanCatalogueKind; version: number }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [actionFailure, setActionFailure] = useState<string | null>(null);
  const query = useInfiniteQuery({
    queryKey: ['plan-catalogue', kind, version],
    queryFn: ({ pageParam }) => listPlanCatalogue(kind, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_after ?? undefined,
  });

  const toggle = async (entry: PlanCatalogueEntry) => {
    setBusy(entry.id);
    setActionFailure(null);
    try {
      await setPlanCatalogueEntryActive(kind, entry.id, !entry.is_active);
    } catch (error) {
      setActionFailure(planCatalogueErrorCode(error) === 'PLAN_RULE_TYPE_ALREADY_ACTIVE'
        ? 'Another rule of this type is active. Retire it first.'
        : 'The change was not confirmed. The list shows what is recorded.');
    }
    await query.refetch();
    setBusy(null);
  };

  if (query.isPending) return <CircularProgress aria-label="Loading entries" />;
  if (query.isError && !query.data) {
    if (planCatalogueErrorCode(query.error)?.startsWith('RELEASE')) {
      return <Alert severity="info" role="alert">This is not available in your school&apos;s release.</Alert>;
    }
    return (
      <Alert severity="error" role="alert"
        action={<Button color="inherit" sx={TARGET} onClick={() => void query.refetch()}>Try again</Button>}>
        Could not load. Try again.
      </Alert>
    );
  }
  const entries = query.data.pages.flatMap((page) => page.items);
  return (
    <Stack spacing={1}>
      {actionFailure && <Alert severity="error" role="alert">{actionFailure}</Alert>}
      {entries.length === 0 && <Typography>No entries yet.</Typography>}
      <List>
        {entries.map((entry) => (
          <ListItem key={entry.id} divider disableGutters sx={{ gap: 2, flexWrap: 'wrap' }}>
            <ListItemText primary={nameOf(entry)}
              secondary={[entry.key, entry.price].filter(Boolean).join(' · ')} />
            <Chip icon={entry.is_active ? <CheckCircleIcon /> : <PauseCircleIcon />}
              label={entry.is_active ? 'Active' : 'Inactive'} />
            <Button sx={TARGET} disabled={busy !== null} onClick={() => void toggle(entry)}
              aria-label={`${entry.is_active ? 'Retire' : 'Activate'} ${nameOf(entry)}`}>
              {entry.is_active ? 'Retire' : 'Activate'}
            </Button>
          </ListItem>
        ))}
      </List>
      {query.isError && <Alert severity="error" role="alert">Could not load. Try again.</Alert>}
      {query.hasNextPage && (
        <Button sx={TARGET} disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          Load more
        </Button>
      )}
    </Stack>
  );
}

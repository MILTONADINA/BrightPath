/**
 * Conduct case list (feature 60, Screen Requirements "Case list and detail").
 *
 * Reads GET /disciplinary/conduct/cases with a keyset cursor (limit <= 100).
 * Only granted partitions are named as available; each withheld partition is a
 * locked row that names its purpose and nothing else. The portal is online
 * only (LB-18): offline it shows an explicit state and saves nothing.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined';
import ConductReviews from './ConductReviews';
import {
  CONDUCT_DEFAULT_PAGE,
  fetchConductCases,
  type ConductCaseSummary,
} from '@/lib/api/disciplinary/conduct';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { COPY, PARTITION_PURPOSE, caseReference } from './conduct-copy';
import { conductCaseHref } from './conduct-paths';
import {
  ConductEmpty,
  ConductLoading,
  ConductOffline,
  ConductQueryError,
  LockedPartitionRow,
} from './ConductStates';

function formatDay(iso: string | null): string {
  if (!iso) return 'Date not recorded';
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? 'Date not recorded' : value.toLocaleDateString();
}

function CaseRow({ row }: { row: ConductCaseSummary }) {
  const ref = caseReference(row.incident_id);
  return (
    <ListItem disableGutters sx={{ display: 'block', py: 1.5 }}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
        >
          <Box>
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
              {ref}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Reported: {formatDay(row.reported_at)}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            {row.learner_status === 'allegation' ? (
              <Chip label={COPY.allegationLabel} variant="outlined" size="small" />
            ) : (
              <Chip label={`Status: ${row.learner_status}`} variant="outlined" size="small" />
            )}
            <Button
              component={RouterLink}
              to={conductCaseHref(row)}
              variant="outlined"
              size="small"
              aria-label={`${COPY.openCase}: ${ref}`}
            >
              {COPY.openCase}
            </Button>
          </Stack>
        </Stack>
        {row.granted_partitions.length > 0 && (
          <Typography variant="body2" sx={{ mt: 1 }}>
            You can see: {row.granted_partitions.map((p) => PARTITION_PURPOSE[p]).join(', ')}.
          </Typography>
        )}
        {row.withheld_partitions.length > 0 && (
          <Stack spacing={1} sx={{ mt: 1 }}>
            {row.withheld_partitions.map((partition) => (
              <LockedPartitionRow key={partition} partition={partition} />
            ))}
          </Stack>
        )}
      </Paper>
    </ListItem>
  );
}

export default function ConductCaseList() {
  const isOnline = useOnlineStatus();
  const query = useInfiniteQuery({
    queryKey: ['conduct', 'cases'],
    queryFn: ({ pageParam }) =>
      fetchConductCases({ cursor: pageParam, limit: CONDUCT_DEFAULT_PAGE }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    enabled: isOnline,
    retry: false,
  });

  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];

  let body: JSX.Element;
  if (!isOnline) {
    body = <ConductOffline />;
  } else if (query.isPending) {
    body = <ConductLoading label="Loading conduct cases" />;
  } else if (query.isError) {
    body = <ConductQueryError error={query.error} onRetry={() => void query.refetch()} />;
  } else if (rows.length === 0) {
    body = <ConductEmpty text={COPY.empty} />;
  } else {
    body = (
      <>
        <List aria-label="Conduct cases" disablePadding>
          {rows.map((row) => (
            <CaseRow key={row.incident_id} row={row} />
          ))}
        </List>
        {query.hasNextPage && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Button
              variant="outlined"
              onClick={() => void query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
            >
              {query.isFetchingNextPage ? 'Loading more cases' : COPY.loadMore}
            </Button>
          </Box>
        )}
      </>
    );
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Box
          component="h1"
          sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1, m: 0 }}
        >
          <GavelOutlinedIcon sx={{ height: 32, width: 32 }} aria-hidden="true" />
          {COPY.listTitle}
        </Box>
        <Typography color="text.secondary">{COPY.listIntro}</Typography>
      </Box>
      {import.meta.env.DEV && <ConductReviews />}
      {body}
    </Box>
  );
}

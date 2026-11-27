/**
 * US-38.2 (BP-TRANSPORT-ROUTE-001, FR-011/FR-012): publish a route version and
 * read its version history.
 *
 * The draft shows stops and times only (the server returns no learner and zero
 * riders for a draft); each published version is immutable and listed newest
 * first, so earlier trips keep the version they were assigned. Nothing here
 * renders a learner, an address or a location trail.
 */
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  classifyTransportFailure,
  fetchRouteVersions,
  publishRouteVersion,
  type MinimumStop,
} from '@/lib/api/transport/custody-records';
import { TransportManualProcedureNotice } from './TransportManualProcedureNotice';

function stopLine(stop: MinimumStop): string {
  const times = [stop.pickupTime && `pickup ${stop.pickupTime}`, stop.dropoffTime && `drop-off ${stop.dropoffTime}`]
    .filter(Boolean)
    .join(', ');
  return times ? `${stop.order}. ${stop.label} (${times})` : `${stop.order}. ${stop.label}`;
}

function StopList({ stops, label }: { stops: MinimumStop[]; label: string }) {
  if (stops.length === 0) return <Typography variant="body2">No stops.</Typography>;
  return (
    <List dense aria-label={label}>
      {stops.map((s) => (
        <ListItem key={`${s.order}:${s.label}`}><ListItemText primary={stopLine(s)} /></ListItem>
      ))}
    </List>
  );
}

export interface RouteVersionsDialogProps {
  routeId: string;
  routeName: string;
  open: boolean;
  onClose: () => void;
}

export function RouteVersionsDialog({ routeId, routeName, open, onClose }: RouteVersionsDialogProps) {
  const queryClient = useQueryClient();
  const queryKey = ['transport', 'route-versions', routeId];
  const versions = useInfiniteQuery({
    queryKey,
    enabled: open,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => fetchRouteVersions(routeId, pageParam),
    getNextPageParam: (last) => last.meta.nextBeforeVersion ?? undefined,
  });
  // One intent per publish click; a retry after an unconfirmed answer reuses it.
  const [intentId, setIntentId] = useState(() => crypto.randomUUID());
  const publish = useMutation({
    mutationFn: () => publishRouteVersion(routeId, intentId),
    onSuccess: () => {
      setIntentId(crypto.randomUUID());
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const pages = versions.data?.pages ?? [];
  const draft = pages[0]?.draft;
  const published = pages.flatMap((p) => p.data);
  const readFailure = versions.error ? classifyTransportFailure(versions.error) : null;
  const publishFailure = publish.error ? classifyTransportFailure(publish.error) : null;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="route-versions-title">
      <DialogTitle id="route-versions-title">Route versions: {routeName}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {versions.isLoading && <CircularProgress aria-label="Loading route versions" />}
          {readFailure && <TransportManualProcedureNotice />}
          {draft && (
            <section aria-labelledby="route-draft-heading" data-testid="route-draft">
              <Typography id="route-draft-heading" variant="subtitle2" component="h3">
                Draft (not published)
              </Typography>
              <Typography variant="body2" color="text.secondary">
                A draft shows stops and times only. It shows no learner and enrolls no rider.
              </Typography>
              <StopList stops={draft.stops} label="Draft stops" />
            </section>
          )}
          <section aria-labelledby="route-history-heading" data-testid="route-history">
            <Typography id="route-history-heading" variant="subtitle2" component="h3">
              Published versions
            </Typography>
            {versions.isSuccess && published.length === 0 && (
              <Typography variant="body2">This route has not been published.</Typography>
            )}
            {published.map((v) => (
              <div key={v.version} data-testid={`route-version-${v.version}`}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Version {v.version}, published {new Date(v.publishedAt).toLocaleString()}
                </Typography>
                <StopList stops={v.stops} label={`Version ${v.version} stops`} />
              </div>
            ))}
            <Typography variant="caption" color="text.secondary">
              Trips already assigned keep the version they were assigned.
            </Typography>
            {versions.hasNextPage && (
              <Button onClick={() => { void versions.fetchNextPage(); }} disabled={versions.isFetchingNextPage}>
                Show older versions
              </Button>
            )}
          </section>
          {publishFailure?.kind === 'refused' && <Alert severity="error">Not published ({publishFailure.code}).</Alert>}
          {publishFailure?.kind === 'unconfirmed' && (
            <TransportManualProcedureNotice detail="Publication was not confirmed. Retry to confirm." />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={() => publish.mutate()} disabled={publish.isPending || !draft}>
          {publish.isPending ? 'Publishing…' : 'Publish new version'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default RouteVersionsDialog;

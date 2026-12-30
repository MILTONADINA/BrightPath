/**
 * Supervisor logbook view (feature-92 Screen Requirements items 2 and 3;
 * US-92.4, US-92.7). Limited to a placement the caller supervises and to the
 * exact current version of each entry. Online-only: nothing is cached for
 * offline use and nothing is queued; an offline browser sees a plain notice.
 */

import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  useLogbookHistoryRows,
  usePlacementCaseCatalogue,
  usePlacementCases,
  usePlacementVersion,
  useSupervisorPlacementView,
} from '@/hooks/useTvet/logbookAttest';
import { SupervisorEntryCard, type EntryContext } from './SupervisorEntryCard';
import { RecoveryCasePanel } from './RecoveryCasePanel';
import { SyncProvenancePanel } from './SyncProvenancePanel';
import { classifyLogbookError, LOGBOOK_ERROR_TEXT } from './logbook-errors';
import { employerOutageActive, placementStopped, unsafeActivityActive } from './logbook-view-helpers';

function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

function ViewError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const info = classifyLogbookError(error);
  if (info.kind === 'authority_ended' || info.status === 403) {
    return (
      <Alert severity="error" role="alert">
        {info.kind === 'authority_ended'
          ? LOGBOOK_ERROR_TEXT.authority_ended
          : 'You are not the supervisor of record for this placement, so its logbook is not shown.'}
      </Alert>
    );
  }
  if (info.status === 404) {
    return <Alert severity="warning">This placement was not found.</Alert>;
  }
  return (
    <Alert severity="error" role="alert" action={<Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}>
      {LOGBOOK_ERROR_TEXT[info.kind]}
    </Alert>
  );
}

export default function SupervisorLogbookView() {
  const { placementId } = useParams<{ placementId: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const online = useOnline();
  const [page, setPage] = useState(1);
  const [cursors, setCursors] = useState<string[]>([]);

  const view = useSupervisorPlacementView(placementId, page);
  const history = useLogbookHistoryRows(placementId, view.isSuccess);
  const cases = usePlacementCases(placementId, cursors[cursors.length - 1]);
  const catalogue = usePlacementCaseCatalogue();
  const placementVersion = usePlacementVersion(placementId);

  const reload = () => {
    void view.refetch();
    void history.refetch();
    void cases.refetch();
    void placementVersion.refetch();
  };

  const caseRows = cases.data?.data;
  const ctx: EntryContext = {
    employerOutage: employerOutageActive(caseRows),
    stopped: placementStopped(view.data?.placement.status) || unsafeActivityActive(caseRows),
    historyRows: history.data,
    historyUnavailable: history.isError,
    historyLoading: history.isLoading,
    onReload: reload,
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100, mx: 'auto' }}>
      <Button onClick={() => { void navigate(-1); }} sx={{ mb: 1 }}>
        Back
      </Button>
      <Typography variant="h5" component="h1" sx={{ mb: 1 }}>
        Placement logbook — supervisor
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Each entry is a learner claim until attested. You attest the exact version shown; a
        timestamp, a photo or elapsed time never verifies work.
      </Typography>

      {!online && (
        <Alert severity="warning" sx={{ mb: 2 }} role="status">
          You are offline. This view works online only: nothing you do here is saved until you
          reconnect, and nothing is queued.
        </Alert>
      )}

      {view.isLoading && (
        <Stack spacing={2} aria-busy="true" aria-label="Loading logbook">
          <Skeleton variant="rectangular" height={120} />
          <Skeleton variant="rectangular" height={120} />
        </Stack>
      )}
      {view.isError && <ViewError error={view.error} onRetry={() => void view.refetch()} />}

      {view.data && (
        <Stack spacing={3}>
          <Typography variant="body2" data-testid="placement-status">
            Placement status: {view.data.placement.status} · {view.data.placement.start_date} to{' '}
            {view.data.placement.end_date}
          </Typography>
          {placementStopped(view.data.placement.status) && (
            <Alert severity="error" role="alert">
              {LOGBOOK_ERROR_TEXT.site_suspended}
            </Alert>
          )}
          {ctx.employerOutage && (
            <Alert severity="warning">
              The employer is recorded as unreachable. Claims stay pending and unverified; nothing
              is approved because the review period passes.
            </Alert>
          )}

          <Box component="section" aria-labelledby="entries-heading">
            <Typography id="entries-heading" variant="h6" component="h2" sx={{ mb: 2 }}>
              Log entries
            </Typography>
            {view.data.entries.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No log entries yet.
              </Typography>
            ) : (
              <Stack spacing={2}>
                {view.data.entries.map((entry) => (
                  <SupervisorEntryCard key={`${entry.id}:${entry.entry_version}`} entry={entry} ctx={ctx} />
                ))}
              </Stack>
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous page
              </Button>
              <Button disabled={!view.data.has_more} onClick={() => setPage((p) => p + 1)}>
                Next page
              </Button>
            </Stack>
          </Box>

          <SyncProvenancePanel />

          <RecoveryCasePanel
            placementId={view.data.placement.id}
            placementVersion={placementVersion.data ?? null}
            ownerId={profile?.id ?? null}
            cases={caseRows}
            casesLoading={cases.isLoading}
            casesError={cases.error}
            hasMoreCases={!!cases.data?.next_cursor}
            onNextCases={() => {
              const next = cases.data?.next_cursor;
              if (next) setCursors((c) => [...c, next]);
            }}
            catalogue={catalogue.data}
          />
        </Stack>
      )}
    </Box>
  );
}

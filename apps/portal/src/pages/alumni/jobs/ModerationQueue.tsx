import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Box, Button, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import {
  listAlumniJobModerationQueue,
  type AlumniJobModerationResult,
  type AlumniJobQueueItem,
  type AlumniJobQueueState,
} from '@/lib/api/alumni-jobs';
import { classifyAlumniJobsError, type AlumniJobsError } from './jobs-errors';
import { JobsStateView, JOBS_TARGET_SX } from './JobsStateView';
import { ModerationQueueCard } from './ModerationQueueCard';

/**
 * Jobs moderation queue (spec Screen Requirements; FR-001, US-47.1), loaded
 * from GET /alumni/jobs/moderation-queue for the current leaf school
 * (alumni.job.moderate). States: loading, empty, error (distinct, with
 * retry), denied (absent: renders nothing), offline (connected-only: no
 * request is made and nothing is cached) and conflict (a 409 reloads the
 * latest version so the moderator decides against it). Keyset-paged.
 */

interface Props {
  organizationId: string | null;
  online: boolean;
  timeZone?: string | null;
  /** Bumped by the parent when a new draft was accepted, to reload page one. */
  refreshKey?: number;
  onAbsent?: () => void;
}

type Status = 'loading' | 'ready' | 'error' | 'denied';

const CONFLICT_COPY =
  'Someone changed a posting since you opened it, so your decision was not saved. The latest version has been loaded; review it and decide again.';

export function ModerationQueue({ organizationId, online, timeZone, refreshKey = 0, onAbsent }: Props) {
  const [view, setView] = useState<AlumniJobQueueState>('PENDING');
  const [status, setStatus] = useState<Status>('loading');
  const [items, setItems] = useState<AlumniJobQueueItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<AlumniJobsError | null>(null);
  const [conflict, setConflict] = useState(false);
  const request = useRef(0);

  const load = useCallback(
    async (after: string | null) => {
      if (!organizationId || !online) return;
      const ticket = ++request.current;
      setStatus('loading');
      setError(null);
      try {
        const page = await listAlumniJobModerationQueue({ organization_id: organizationId, state: view, cursor: after });
        if (ticket !== request.current) return;
        setItems((prev) => (after ? [...prev, ...page.items] : page.items));
        setCursor(page.next_cursor);
        setStatus('ready');
      } catch (caught) {
        if (ticket !== request.current) return;
        const classified = classifyAlumniJobsError(caught);
        if (classified.kind === 'absent') onAbsent?.();
        if (classified.kind === 'absent' || classified.kind === 'forbidden') {
          setStatus('denied');
          return;
        }
        setError(classified);
        setStatus('error');
      }
    },
    [organizationId, online, view, onAbsent],
  );

  useEffect(() => {
    void load(null);
  }, [load, refreshKey]);

  const onDecided = useCallback((postingId: string, result: AlumniJobModerationResult) => {
    setConflict(false);
    setItems((prev) =>
      prev.map((item) =>
        item.id === postingId ? { ...item, moderation_state: result.decision, version: result.version } : item,
      ),
    );
  }, []);

  const onCardError = useCallback(
    (_postingId: string, cardError: AlumniJobsError) => {
      if (cardError.kind === 'absent') {
        setStatus('denied');
        onAbsent?.();
        return;
      }
      if (cardError.kind === 'conflict') {
        setConflict(true);
        void load(null);
      }
    },
    [load, onAbsent],
  );

  if (status === 'denied') return null;

  let body: ReactElement | null = null;
  if (!online) {
    body = <JobsStateView state={{ kind: 'offline' }} />;
  } else if (!organizationId) {
    body = <JobsStateView state={{ kind: 'empty', message: 'Choose a school to see its moderation queue.' }} />;
  } else if (status === 'loading' && items.length === 0) {
    body = <JobsStateView state={{ kind: 'loading', label: 'Loading the moderation queue' }} />;
  } else if (status === 'error' && error && items.length === 0) {
    body = <JobsStateView state={{ kind: 'error', error, onRetry: () => void load(null) }} />;
  } else if (items.length === 0) {
    body = (
      <JobsStateView
        state={{
          kind: 'empty',
          message: view === 'PENDING' ? 'No postings are waiting for a decision.' : 'No approved postings to review.',
        }}
      />
    );
  }

  return (
    <Box component="section" aria-labelledby="alumni-jobs-queue-heading">
      <Typography id="alumni-jobs-queue-heading" variant="h6" component="h2" gutterBottom>
        Jobs moderation queue
      </Typography>
      <ToggleButtonGroup
        exclusive
        value={view}
        onChange={(_, next: AlumniJobQueueState | null) => {
          if (next) {
            setItems([]);
            setCursor(null);
            setConflict(false);
            setView(next);
          }
        }}
        aria-label="Queue view"
        sx={{ mb: 2 }}
      >
        <ToggleButton value="PENDING" sx={JOBS_TARGET_SX}>Pending review</ToggleButton>
        <ToggleButton value="APPROVED" sx={JOBS_TARGET_SX}>Live (can be withdrawn)</ToggleButton>
      </ToggleButtonGroup>
      {conflict ? <JobsStateView state={{ kind: 'conflict', message: CONFLICT_COPY }} /> : null}
      {body ?? (
        <Stack spacing={2} sx={{ mt: 1 }}>
          {items.map((item) => (
            <ModerationQueueCard
              key={`${item.id}:${item.version}`}
              item={item}
              organizationId={organizationId as string}
              online={online}
              timeZone={timeZone}
              onDecided={onDecided}
              onError={onCardError}
              onAbsent={onAbsent}
            />
          ))}
          {status === 'error' && error ? (
            <JobsStateView state={{ kind: 'error', error, onRetry: () => void load(cursor) }} />
          ) : null}
          {status === 'loading' ? <JobsStateView state={{ kind: 'loading', label: 'Loading postings' }} /> : null}
          {status === 'ready' && cursor ? (
            <Box>
              <Button variant="outlined" onClick={() => void load(cursor)} sx={JOBS_TARGET_SX}>
                Show more postings
              </Button>
            </Box>
          ) : null}
        </Stack>
      )}
    </Box>
  );
}

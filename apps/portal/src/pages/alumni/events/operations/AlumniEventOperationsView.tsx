/**
 * Feature 46 staff operations view for ONE alumni event (US-46.4..US-46.7):
 * Registrations, Check-in, Attendance (a separate step) and the Operator view.
 * Reads and writes go only to the NestJS alumni event operations through
 * `@brightpath/shared/api`; online-only, nothing cached on the device. When
 * the server denies the operation (capability or release profile), the view
 * renders the denied state and offers no action.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import type { AlumniCheckIn } from '@/lib/api/alumni-event-operations';
import { useAlumniEventReservations, useAlumniEventSummary } from '@/hooks/useAlumniEventOperations';
import { AttendanceDecisionPanel } from './AttendanceDecisionPanel';
import { CheckInPanel } from './CheckInPanel';
import { KeysetPager } from './KeysetPager';
import { useKeysetCursor } from './KeysetPager.helpers';
import { classifyAlumniError } from './operation-state';
import { LoadingState, OperationNotice } from './OperationsUi';
import { OperatorViewPanel } from './OperatorViewPanel';
import { mergeEvidence, participantsFrom } from './participants';
import { ReservationsTable } from './ReservationsTable';

type TabKey = 'registrations' | 'check-in' | 'attendance' | 'operator';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'registrations', label: 'Registrations' },
  { key: 'check-in', label: 'Check-in' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'operator', label: 'Operator view' },
];

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export function AlumniEventOperationsView({ eventId, title }: { eventId: string; title?: string }) {
  const online = useOnline();
  const summary = useAlumniEventSummary(eventId);
  const pager = useKeysetCursor();
  const reservations = useAlumniEventReservations(eventId, pager.cursor);
  const [tab, setTab] = useState<TabKey>('registrations');
  const [evidence, setEvidence] = useState<AlumniCheckIn[]>([]);

  useEffect(() => {
    setEvidence([]);
    setTab('registrations');
    pager.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the event changes
  }, [eventId]);

  if (!eventId) return null;
  if (summary.isLoading) return <LoadingState label="Loading alumni event" />;
  if (summary.error) {
    return <OperationNotice error={classifyAlumniError(summary.error)} onRetry={() => void summary.refetch()} />;
  }
  const publishedVersion = summary.data?.published_version ?? null;
  const participants = participantsFrom(reservations.data?.items ?? []);
  const participantPager = (
    <KeysetPager
      page={pager.page}
      nextCursor={reservations.data?.next_cursor}
      onNext={pager.next}
      onPrev={pager.prev}
      label="Participants"
    />
  );
  const participantsNotice = reservations.isLoading ? (
    <LoadingState label="Loading participants" />
  ) : reservations.error ? (
    <OperationNotice error={classifyAlumniError(reservations.error)} onRetry={() => void reservations.refetch()} />
  ) : null;

  return (
    <Box component="section" aria-labelledby="alumni-event-ops-title" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography id="alumni-event-ops-title" component="h2" variant="h6">
          {title ? `Event operations: ${title}` : 'Alumni event operations'}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {publishedVersion === null
            ? 'Not published. Registrations can be reviewed; check-in needs a published version.'
            : `Published version ${publishedVersion}. Times are in the school's time zone.`}
        </Typography>
      </Box>
      {!online && (
        <Alert severity="warning" icon={<WifiOffIcon />} role="alert" data-operation-state="offline">
          You are offline. These operations need a connection and nothing is saved on this device. Reconnect, then check status.
        </Alert>
      )}
      <Tabs
        value={tab}
        onChange={(_, value: TabKey) => setTab(value)}
        aria-label="Alumni event operations"
        variant="scrollable"
        allowScrollButtonsMobile
      >
        {TABS.map((t) => (
          <Tab key={t.key} value={t.key} label={t.label} id={`alumni-ops-tab-${t.key}`} aria-controls={`alumni-ops-panel-${t.key}`} sx={{ minHeight: 48 }} />
        ))}
      </Tabs>
      <Box role="tabpanel" id={`alumni-ops-panel-${tab}`} aria-labelledby={`alumni-ops-tab-${tab}`}>
        {tab === 'registrations' && <ReservationsTable eventId={eventId} />}
        {tab === 'check-in' &&
          (participantsNotice ?? (
            <>
              <CheckInPanel
                eventId={eventId}
                publishedVersion={publishedVersion}
                participants={participants}
                evidence={evidence}
                onEvidence={(row) => setEvidence((prev) => mergeEvidence(prev, row))}
                onReloadVersion={() => void summary.refetch()}
              />
              {participantPager}
            </>
          ))}
        {tab === 'attendance' &&
          (participantsNotice ?? (
            <>
              <AttendanceDecisionPanel eventId={eventId} participants={participants} evidence={evidence} />
              {participantPager}
            </>
          ))}
        {tab === 'operator' && <OperatorViewPanel eventId={eventId} />}
      </Box>
    </Box>
  );
}

export default AlumniEventOperationsView;

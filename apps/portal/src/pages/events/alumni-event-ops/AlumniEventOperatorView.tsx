/**
 * Feature 48 operator view (US-48.5..US-48.9), mounted from EventAttendeesPage.
 *
 * - Absent unless the caller holds at least one event-operation capability
 *   (deny-by-default; see capabilities.ts TODO(OQ-48-PORTAL-CAPABILITIES)).
 * - Connected-only: while offline every action is blocked and nothing is
 *   queued or stored locally.
 * - Publication, attendance, media, survey/feedback and thanks are separate
 *   tabs; the three disclosure tabs carry their own consent indicator.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CloudOffIcon from '@mui/icons-material/CloudOff';

import { useAuth } from '@/contexts/AuthContext';
import { AttendanceTab } from './AttendanceTab';
import {
  useAlumniEventOpsCapabilities,
  type AlumniEventOpsCapabilitySet,
  type AlumniEventOpsOperation,
} from './capabilities';
import { FeedbackTab } from './FeedbackTab';
import { MediaTab } from './MediaTab';
import { AlumniEventOpsProvider, type AlumniEventOpsContextValue } from './ops-shared';
import { PublicationPanel } from './PublicationPanel';
import { ThanksTab } from './ThanksTab';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TABS = [
  { key: 'attendance', label: 'Check-in and attendance' },
  { key: 'publication', label: 'Publication' },
  { key: 'media', label: 'Media' },
  { key: 'feedback', label: 'Survey and feedback' },
  { key: 'thanks', label: 'Thanks' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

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

interface AlumniEventOperatorViewProps {
  /** Test/integration seam; production resolves deny-by-default capabilities. */
  capabilities?: AlumniEventOpsCapabilitySet;
}

export function AlumniEventOperatorView({ capabilities: injected }: AlumniEventOperatorViewProps) {
  const resolved = useAlumniEventOpsCapabilities();
  const capabilities = injected ?? resolved;
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId?.() ?? null;
  const online = useOnline();
  const [eventId, setEventId] = useState('');
  const [versionText, setVersionText] = useState('1');
  const [tab, setTab] = useState<TabKey>('attendance');
  const [disabledOps, setDisabledOps] = useState<ReadonlySet<AlumniEventOpsOperation>>(new Set());

  const markDisabled = useCallback((op: AlumniEventOpsOperation) => {
    setDisabledOps((prev) => (prev.has(op) ? prev : new Set([...prev, op])));
  }, []);

  const trimmedEvent = eventId.trim();
  const eventVersion = Number.parseInt(versionText, 10);
  const versionValid = Number.isInteger(eventVersion) && eventVersion >= 1 && String(eventVersion) === versionText.trim();
  const ready = UUID.test(trimmedEvent) && versionValid && Boolean(organizationId);

  const context = useMemo<AlumniEventOpsContextValue | null>(
    () =>
      ready && organizationId
        ? { eventId: trimmedEvent, organizationId, eventVersion, capabilities, disabledOps, markDisabled }
        : null,
    [ready, trimmedEvent, organizationId, eventVersion, capabilities, disabledOps, markDisabled],
  );

  // Denied means absent: no capability, no operator view.
  if (capabilities.size === 0) return null;

  return (
    <Card component="section" aria-labelledby="ev48-operator-heading">
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography id="ev48-operator-heading" variant="h5" component="h2">
          Alumni event operations
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Registration, check-in, attendance, media, feedback and thank-you messages are separate decisions. Doing one
          never permits another.
        </Typography>

        {!online && (
          <Alert severity="warning" icon={<CloudOffIcon fontSize="inherit" />} role="status">
            You are offline. Event operations need a connection; nothing is queued or saved on this device.
          </Alert>
        )}
        {!organizationId && (
          <Alert severity="error" role="alert">
            Your account is not linked to a school, so event operations cannot be scoped. Ask an administrator.
          </Alert>
        )}

        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            label="Alumni event ID"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            error={trimmedEvent.length > 0 && !UUID.test(trimmedEvent)}
            helperText={trimmedEvent.length > 0 && !UUID.test(trimmedEvent) ? 'Enter a valid event ID' : ' '}
          />
          <TextField
            label="Event version"
            value={versionText}
            onChange={(e) => setVersionText(e.target.value)}
            error={!versionValid}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
            helperText={versionValid ? 'The exact version you are working' : 'Enter a whole number from 1'}
          />
        </Box>

        {!context ? (
          <Typography role="status">Enter an event ID and version to start.</Typography>
        ) : (
          <AlumniEventOpsProvider value={context}>
            <Tabs
              value={tab}
              onChange={(_, value: TabKey) => setTab(value)}
              aria-label="Event operation areas"
              variant="scrollable"
              allowScrollButtonsMobile
            >
              {TABS.map((t) => (
                <Tab
                  key={t.key}
                  value={t.key}
                  label={t.label}
                  id={`ev48-tab-${t.key}`}
                  aria-controls={`ev48-panel-${t.key}`}
                  sx={{ minHeight: 48 }}
                />
              ))}
            </Tabs>
            <Box
              role="tabpanel"
              id={`ev48-panel-${tab}`}
              aria-labelledby={`ev48-tab-${tab}`}
              // Offline: the client refuses to send (AlumniEventOpsError
              // 'offline') and each action reports that nothing was saved.
              sx={{ pt: 2 }}
            >
              {tab === 'attendance' && <AttendanceTab />}
              {tab === 'publication' && <PublicationPanel />}
              {tab === 'media' && <MediaTab />}
              {tab === 'feedback' && <FeedbackTab />}
              {tab === 'thanks' && <ThanksTab />}
            </Box>
          </AlumniEventOpsProvider>
        )}
      </CardContent>
    </Card>
  );
}

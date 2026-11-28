/**
 * Feature 43 "Capture settings (admin)" (FR-004, FR-008, FR-009, US-43.5).
 *
 * Lists each capture channel (manual, QR, card, location, biometric) with its
 * current state from GET /staff/capture-capabilities/:organizationId. The
 * backend exposes no capability-write operation, so every toggle is read-only
 * (deny by default) and changes are made by the approval process. Location and
 * biometric show "Requires impact assessment and accessible alternative".
 * This screen never requests geolocation, a credential or any biometric datum.
 *
 * States: idle, loading, empty, error (distinct from empty), denied and
 * offline (connected-only; nothing saved locally).
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { getWorkLeaveCaptureCapabilities, type WorkLeaveCaptureCapabilities } from '@/lib/api/work-leave/time';
import { OfflineBanner } from '../assessments/WorkLeaveStatus';
import { useOnlineStatus } from '../assessments/WorkLeaveStatus.helpers';
import { TimeDeniedState, TimeInlineError } from '../time/TimeStatus';
import { APPROVAL_PROCESS_COPY, PRIVACY_COPY, TARGET_SX, classifyTimeError, isTimeDenied, type TimeError } from '../time/timeCopy';
import CaptureChannelRow from './CaptureChannelRow';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ReadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; caps: WorkLeaveCaptureCapabilities }
  | { status: 'error'; error: TimeError }
  | { status: 'denied'; error: TimeError };

export default function CaptureSettingsPage() {
  const online = useOnlineStatus();
  const [schoolId, setSchoolId] = useState('');
  const [state, setState] = useState<ReadState>({ status: 'idle' });
  const lastId = useRef<string | null>(null);
  const seq = useRef(0);

  const valid = UUID.test(schoolId.trim());
  const busy = state.status === 'loading';

  const read = async (organizationId: string) => {
    lastId.current = organizationId;
    const mine = ++seq.current;
    setState({ status: 'loading' });
    try {
      const caps = await getWorkLeaveCaptureCapabilities(organizationId);
      if (mine === seq.current) setState({ status: 'ready', caps });
    } catch (err) {
      if (mine !== seq.current) return;
      const error = classifyTimeError(err);
      setState(isTimeDenied(error.kind) ? { status: 'denied', error } : { status: 'error', error });
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid || !online || busy) return;
    void read(schoolId.trim());
  };

  if (state.status === 'denied') {
    return (
      <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 840 }}>
        <TimeDeniedState title="Capture settings are not available to you" error={state.error} />
      </Box>
    );
  }

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 840 }}>
      <Stack spacing={3}>
        <Typography variant="h4" component="h1">
          Capture settings
        </Typography>
        <Alert severity="info" icon={<InfoOutlined aria-hidden />} role="note">
          {APPROVAL_PROCESS_COPY} {PRIVACY_COPY} Location and biometric capture stay off unless an impact assessment
          and an accessible alternative are approved; a missing or failed capture is never treated as absence.
        </Alert>
        {!online ? <OfflineBanner /> : null}

        <Paper component="form" variant="outlined" onSubmit={submit} noValidate sx={{ p: 2 }} aria-label="Choose school">
          <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }} sx={{ alignItems: { sm: 'flex-start' } }}>
            <TextField label="School ID" required value={schoolId} onChange={(e) => setSchoolId(e.target.value)}
              error={schoolId !== '' && !valid} helperText="The school (organization) identifier" />
            <Button type="submit" variant="contained" disabled={!valid || !online || busy} sx={TARGET_SX}>
              Show settings
            </Button>
          </Stack>
        </Paper>

        {state.status === 'idle' ? (
          <Typography variant="body2" color="text.secondary">Choose a school to see its capture channels.</Typography>
        ) : null}
        {busy ? <CircularProgress aria-label="Loading capture settings" /> : null}
        {state.status === 'error' ? (
          <TimeInlineError
            error={state.error}
            action={
              <Button color="inherit" sx={TARGET_SX} disabled={!online || !lastId.current}
                onClick={() => lastId.current && void read(lastId.current)}>
                Retry
              </Button>
            }
          />
        ) : null}
        {state.status === 'ready' && state.caps.channels.length === 0 ? (
          <Typography data-testid="capture-empty">No capture channels were reported for this school.</Typography>
        ) : null}
        {state.status === 'ready' && state.caps.channels.length > 0 ? (
          <Box component="section" aria-labelledby="capture-channels-title">
            <Typography id="capture-channels-title" component="h2" variant="h6" gutterBottom>
              Channels
            </Typography>
            <Box component="ul" sx={{ p: 0, m: 0 }}>
              {state.caps.channels.map((setting) => (
                <CaptureChannelRow key={setting.channel} setting={setting} />
              ))}
            </Box>
          </Box>
        ) : null}
      </Stack>
    </Box>
  );
}

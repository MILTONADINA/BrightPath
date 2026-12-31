/**
 * J172 (feature 43, PROVISIONAL 2026-12-30): the capture settings screen of the
 * named grant holder. The school is the one the session acts in. Only channels
 * the server marks changeable can be switched on; location and biometric wait
 * for an impact assessment and an accessible alternative. Connected only.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { changeCaptureSetting, getCaptureSettings, type CaptureSetting, type CaptureSettings } from '@/lib/api/work-leave/capture-settings';
import { OfflineBanner } from '../assessments/WorkLeaveStatus';
import { useOnlineStatus } from '../assessments/WorkLeaveStatus.helpers';
import { classifyWorkLeaveError, type WorkLeaveError } from '../assessments/workLeaveErrors';
import { PRIVACY_COPY } from '../time/timeCopy';
import CaptureChannelRow from './CaptureChannelRow';

const NOT_IN_RELEASE = "This is not available in your school's release.";
const NOT_YOURS = 'You do not have permission to change capture settings.';

type ReadState =
  | { status: 'loading' }
  | { status: 'ready'; settings: CaptureSettings }
  | { status: 'failed'; error: WorkLeaveError };

function readMessage({ kind }: WorkLeaveError): string {
  if (kind === 'disabled') return NOT_IN_RELEASE;
  if (kind === 'denied') return NOT_YOURS;
  return 'Could not load. Try again.';
}

function writeMessage({ kind, code }: WorkLeaveError): string {
  if (kind === 'stale') return 'This setting changed since you read it. The current value is shown.';
  if (kind === 'disabled') return NOT_IN_RELEASE;
  if (kind === 'denied') return NOT_YOURS;
  if (code === 'SECURITY.STEP_UP.REQUIRED') return 'Confirm your second factor, then try again.';
  return 'The change was not confirmed. Check the current value and try again.';
}

export default function CaptureSettingsManagePage() {
  const schoolId = useAuth().getCurrentOrganizationId();
  const online = useOnlineStatus();
  const [state, setState] = useState<ReadState>({ status: 'loading' });
  const [writeError, setWriteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  const read = useCallback(async () => {
    if (!schoolId) return;
    const mine = ++seq.current;
    setState({ status: 'loading' });
    try {
      const settings = await getCaptureSettings(schoolId);
      if (mine === seq.current) setState({ status: 'ready', settings });
    } catch (error) {
      if (mine === seq.current) setState({ status: 'failed', error: classifyWorkLeaveError(error) });
    }
  }, [schoolId]);

  useEffect(() => {
    void read();
  }, [read]);

  const change = async (setting: CaptureSetting, enabled: boolean) => {
    if (!schoolId || busy) return;
    setBusy(true);
    setWriteError(null);
    try {
      await changeCaptureSetting(schoolId, setting, enabled);
    } catch (error) {
      setWriteError(writeMessage(classifyWorkLeaveError(error)));
    }
    // Always read back: the server's value is the only one shown.
    await read();
    setBusy(false);
  };

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 840 }}>
      <Stack spacing={3}>
        <Typography variant="h4" component="h1">
          Capture settings
        </Typography>
        <Alert severity="info" role="note">
          {PRIVACY_COPY} Switching a channel on records the school&apos;s setting; it does not by itself start any capture.
        </Alert>
        {!online ? <OfflineBanner /> : null}
        {writeError ? <Alert severity="error" role="alert">{writeError}</Alert> : null}
        {!schoolId ? (
          <Alert severity="info" role="status">
            Capture settings belong to one school, and your access does not name exactly one.
          </Alert>
        ) : null}
        {schoolId && state.status === 'loading' ? <CircularProgress aria-label="Loading capture settings" /> : null}
        {state.status === 'failed' ? (
          <Alert
            severity="error"
            role="alert"
            action={
              <Button color="inherit" sx={{ minBlockSize: 48 }} onClick={() => void read()}>
                Retry
              </Button>
            }
          >
            {readMessage(state.error)}
          </Alert>
        ) : null}
        {state.status === 'ready' ? (
          <Box component="ul" aria-label="Channels" sx={{ p: 0, m: 0 }}>
            {state.settings.channels.map((setting) => (
              <CaptureChannelRow
                key={setting.channel}
                setting={setting}
                locked={busy || !online || !(setting.changeable || setting.enabled)}
                onChange={(enabled) => void change(setting, enabled)}
              />
            ))}
          </Box>
        ) : null}
      </Stack>
    </Box>
  );
}

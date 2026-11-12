/**
 * Confidential boarding welfare support (US-06.9, FR-009, FR-012;
 * BP-BOARDING-WELFARE-001).
 *
 * Restricted screen: the server admits only the purpose-limited welfare
 * audience (WELFARE_READ / WELFARE_WRITE capability for the learner) and
 * audits every read. A denied caller sees the same state as "not found". This
 * page is never linked from the dormitory dashboard, keeps the learner id out
 * of the URL, and puts no welfare content in toasts, logs or analytics.
 * Online only.
 */

import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useWelfareEvents } from '@/hooks/useBoarding/use-welfare-events';
import { isDeniedRead, isUnavailableRead } from '@/lib/api/boarding/intent';
import { isUuid } from '@/components/boarding/transitions/format';
import { OfflineNotice, ProcedureNotice } from '@/components/boarding/transitions/ScreenStates';
import { WelfareEventForm } from '@/components/boarding/transitions/WelfareEventForm';
import { WelfareEventList } from '@/components/boarding/transitions/WelfareEventList';

export default function WelfarePage() {
  const online = useOnlineStatus();
  const [learnerInput, setLearnerInput] = useState('');
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  // FR-010: shares the list's first-page query; when it is denied or not
  // enabled for this release, the record form is not offered.
  const events = useWelfareEvents(learnerId);
  const readBlocked =
    events.isError && (isDeniedRead(events.error) || isUnavailableRead(events.error));

  const open = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!isUuid(learnerInput)) return;
    setLearnerId(learnerInput.trim());
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 900, marginInline: 'auto' }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
        Welfare support (restricted)
      </Typography>
      <ProcedureNotice />
      {!online && <OfflineNotice />}

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Box component="form" noValidate onSubmit={open}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'flex-start' }}>
            <TextField
              label="Learner ID"
              value={learnerInput}
              onChange={(e) => setLearnerInput(e.target.value)}
              error={touched && !isUuid(learnerInput)}
              helperText={touched && !isUuid(learnerInput) ? 'Enter the learner ID' : ' '}
              slotProps={{ htmlInput: { autoComplete: 'off' } }}
              required
              sx={{ flex: 1 }}
            />
            <Button type="submit" variant="contained" disabled={!online} sx={{ minHeight: 48 }}>
              Open
            </Button>
            {learnerId && (
              <Button
                onClick={() => {
                  setLearnerId(null);
                  setLearnerInput('');
                  setTouched(false);
                }}
                sx={{ minHeight: 48 }}
              >
                Close
              </Button>
            )}
          </Stack>
        </Box>
      </Paper>

      {learnerId ? (
        <Paper variant="outlined" sx={{ p: 2 }} key={learnerId}>
          <WelfareEventList learnerId={learnerId} />
          {readBlocked ? null : (
            <>
              <Divider sx={{ my: 3 }} />
              <WelfareEventForm learnerId={learnerId} online={online} />
            </>
          )}
        </Paper>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Enter a learner ID to open their support record.
        </Typography>
      )}
    </Box>
  );
}

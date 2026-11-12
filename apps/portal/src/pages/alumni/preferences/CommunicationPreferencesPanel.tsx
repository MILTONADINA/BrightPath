/**
 * Communication preferences (feature 47: FR-006, FR-007, US-47.3, US-47.4).
 * Spec "Screen Requirements": separate controls for newsletter, event
 * reminders, emergency notices and fundraising, each with channel and
 * frequency, a quiet-hours display and a withdraw action that confirms the
 * effect on queued messages.
 *
 * OPEN QUESTIONS (recorded, deny by default):
 * - The spec declares no GET route for current consents or for the school's
 *   quiet-hours policy. No read is invented: current state shows "not known"
 *   and quiet hours show "set by the school, shown when available".
 * - The spec says alumnus-facing screens are a later profile, while this panel
 *   acts on `/alumni/me`. It is mounted for staff hosts and every action is
 *   refused server-side until the profile admits it; a disabled answer
 *   removes the controls (denied = absent).
 * - The spec names "toggles"; a Switch drawn off would assert "not consented",
 *   which cannot be known without a read, so explicit Opt in / Withdraw
 *   actions with status text are used instead.
 *
 * Online-only: offline disables every action and nothing is queued on device.
 */

import * as React from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import NightsStayOutlinedIcon from '@mui/icons-material/NightsStayOutlined';
import { ALUMNI_COMMUNICATION_PURPOSES } from '@/lib/api/alumni-consents';
import {
  ABSENT_TEXT,
  NO_RELATIONSHIP_TEXT,
  OFFLINE_NOTICE,
  PANEL_INTRO,
  QUIET_HOURS_TEXT,
} from './preferences-copy';
import { useOnline } from './preferences-state';
import { PurposePreferenceCard, type PanelDenial } from './PurposePreferenceCard';

export function CommunicationPreferencesPanel() {
  const online = useOnline();
  const [denial, setDenial] = React.useState<PanelDenial | null>(null);

  if (denial) {
    return (
      <Box
        data-testid="preferences-absent"
        role="status"
        sx={{ display: 'flex', gap: 1, alignItems: 'center', p: 2 }}
      >
        <BlockIcon aria-hidden fontSize="small" />
        <Typography variant="body2">{denial === 'absent' ? ABSENT_TEXT : NO_RELATIONSHIP_TEXT}</Typography>
      </Box>
    );
  }

  return (
    <Stack spacing={2} component="section" aria-labelledby="preferences-heading" data-testid="preferences-panel">
      <Typography id="preferences-heading" variant="h5" component="h2">
        Communication preferences
      </Typography>
      <Typography variant="body2">{PANEL_INTRO}</Typography>
      <Paper
        variant="outlined"
        data-testid="quiet-hours-display"
        sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', p: 1.5, bgcolor: 'action.hover' }}
      >
        <NightsStayOutlinedIcon aria-hidden sx={{ mt: 0.25 }} />
        <Typography variant="body2">{QUIET_HOURS_TEXT}</Typography>
      </Paper>
      {!online && (
        <Alert
          severity={OFFLINE_NOTICE.tone}
          icon={<CloudOffIcon fontSize="inherit" />}
          role="status"
          data-testid="preferences-offline"
        >
          {OFFLINE_NOTICE.text}
        </Alert>
      )}
      {ALUMNI_COMMUNICATION_PURPOSES.map((purpose) => (
        <PurposePreferenceCard key={purpose} purpose={purpose} online={online} onDenied={setDenial} />
      ))}
    </Stack>
  );
}

/**
 * features/feature-09 FR-012. One channel-and-purpose preference row. A
 * switchable purpose gets a labelled switch with a 48 x 48 touch target; a
 * required notice is rendered read-only (text and icon), never as a toggle.
 * Status is conveyed by text and icon, not colour alone.
 */

import Box from '@mui/material/Box';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import GppGoodIcon from '@mui/icons-material/GppGood';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import NotificationsOffIcon from '@mui/icons-material/NotificationsOff';
import {
  CHANNEL_LABELS,
  type CommPreference,
  type PreferenceChannel,
  type PreferencePurpose,
  PURPOSE_LABELS,
} from '@/lib/api/comm-preferences';
import { TOUCH_TARGET } from '@/components/communication-safety/SafetyStates.helpers';

export interface PreferenceRowProps {
  purpose: PreferencePurpose;
  channel: PreferenceChannel;
  current: CommPreference | undefined;
  switchable: boolean;
  /** False while offline or while a change is being saved. */
  enabled: boolean;
  onChange: (next: 'opted_in' | 'opted_out') => void;
}

export function PreferenceRow({ purpose, channel, current, switchable, enabled, onChange }: PreferenceRowProps) {
  const purposeLabel = PURPOSE_LABELS[purpose];
  const channelLabel = CHANNEL_LABELS[channel];
  const optedOut = current?.state === 'opted_out';
  const headingId = `pref-${purpose}-${channel}`;

  const status = optedOut ? (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <NotificationsOffIcon aria-hidden="true" fontSize="small" />
      <Typography variant="body2">Switched off</Typography>
    </Box>
  ) : (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <NotificationsActiveIcon aria-hidden="true" fontSize="small" />
      <Typography variant="body2">{current ? 'Switched on' : 'On (no choice made yet)'}</Typography>
    </Box>
  );

  return (
    <Box
      component="li"
      aria-labelledby={headingId}
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        py: 2,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Box sx={{ minWidth: 0, flex: '1 1 16rem' }}>
        <Typography id={headingId} component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          {purposeLabel}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {channelLabel}
        </Typography>
        {status}
        {current && (
          <Typography variant="caption" color="text.secondary">
            In effect from {new Date(current.effective_at).toLocaleString()}
          </Typography>
        )}
      </Box>
      {switchable ? (
        <FormControlLabel
          sx={{ ...TOUCH_TARGET, m: 0 }}
          control={
            <Switch
              checked={!optedOut}
              disabled={!enabled}
              onChange={(_, checked) => onChange(checked ? 'opted_in' : 'opted_out')}
              slotProps={{ input: { 'aria-label': `${purposeLabel} by ${channelLabel}` } }}
              sx={{ ...TOUCH_TARGET }}
            />
          }
          label={optedOut ? 'Off' : 'On'}
        />
      ) : (
        <Box
          role="note"
          sx={{ display: 'flex', alignItems: 'center', gap: 1, maxWidth: '20rem' }}
        >
          <GppGoodIcon aria-hidden="true" fontSize="small" />
          <Typography variant="body2">Required notice. It cannot be switched off here.</Typography>
        </Box>
      )}
    </Box>
  );
}

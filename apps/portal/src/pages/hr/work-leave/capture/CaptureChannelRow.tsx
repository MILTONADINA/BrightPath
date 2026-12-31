/**
 * One capture channel and its current state (FR-008, FR-009, US-43.5).
 * Without `onChange` the switch is read-only (deny by default). The reason is
 * visible text linked by aria-describedby, because a disabled control cannot
 * take focus to reveal a tooltip.
 */
import Box from '@mui/material/Box';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import DoNotDisturbOnOutlined from '@mui/icons-material/DoNotDisturbOnOutlined';
import {
  WORK_LEAVE_HIGH_RISK_CHANNELS,
  type WorkLeaveCaptureChannel,
  type WorkLeaveCaptureChannelSetting,
} from '@/lib/api/work-leave/time';
import { HIGH_RISK_REASON, channelLabel } from '../time/timeCopy';

function isHighRiskChannel(channel: string): boolean {
  return (WORK_LEAVE_HIGH_RISK_CHANNELS as readonly string[]).includes(channel as WorkLeaveCaptureChannel);
}

interface CaptureChannelRowProps {
  setting: WorkLeaveCaptureChannelSetting;
  /** With `onChange`, whether the switch is closed just now. */
  locked?: boolean;
  onChange?: (enabled: boolean) => void;
}

export default function CaptureChannelRow({ setting, locked = false, onChange }: CaptureChannelRowProps) {
  const label = channelLabel(setting.channel);
  const reasonId = `capture-reason-${setting.channel}`;
  const highRisk = isHighRiskChannel(setting.channel);
  const openCopy = onChange ? 'Switching off is always allowed.' : 'Changes are made by the approval process.';
  const reason = highRisk ? HIGH_RISK_REASON : openCopy;
  return (
    <Box
      component="li"
      data-testid={`capture-channel-${setting.channel}`}
      sx={{ listStyle: 'none', py: 1.5, borderTop: 1, borderColor: 'divider' }}
    >
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
        <FormControlLabel
          sx={{ minHeight: 48, m: 0 }}
          control={
            <Switch
              checked={setting.enabled === true}
              disabled={!onChange || locked}
              readOnly={!onChange}
              onChange={(event) => onChange?.(event.target.checked)}
              slotProps={{ input: { 'aria-describedby': reasonId } }}
            />
          }
          label={label}
        />
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} data-testid="capture-channel-state">
          {setting.enabled ? (
            <CheckCircleOutline aria-hidden color="success" />
          ) : (
            <DoNotDisturbOnOutlined aria-hidden color="disabled" />
          )}
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {setting.enabled ? 'On' : 'Off'}
          </Typography>
        </Stack>
      </Stack>
      <Typography id={reasonId} variant="body2" color="text.secondary">
        {reason}
      </Typography>
    </Box>
  );
}

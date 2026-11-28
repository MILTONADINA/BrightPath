/**
 * Feature 40 FR-004 / FR-017: one learner's mark as always-visible buttons.
 * No hover-only menu, no gesture: every status is a 48 x 48 CSS px toggle
 * with icon + text, named with the learner ("Present: Amina Yusuf"), and the
 * group is keyboard operable (Tab into the group, Space/Enter to choose).
 */
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import PersonOffIcon from '@mui/icons-material/PersonOff';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import type { ReactElement } from 'react';
import type { AttendanceDraftStatus } from '../attendance-marking-guard';
import { ATTENDANCE_STATUS_UX } from './attendance-status-ux.helpers';

const OPTIONS: ReadonlyArray<{ value: AttendanceDraftStatus; icon: ReactElement }> = [
  { value: 'unmarked', icon: <RemoveCircleOutlineIcon aria-hidden="true" /> },
  { value: 'present', icon: <HowToRegIcon aria-hidden="true" /> },
  { value: 'absent', icon: <PersonOffIcon aria-hidden="true" /> },
  { value: 'late', icon: <AccessTimeIcon aria-hidden="true" /> },
  { value: 'excused', icon: <CheckCircleOutlineIcon aria-hidden="true" /> },
];

export interface AttendanceStatusToggleProps {
  learnerName: string;
  value: AttendanceDraftStatus;
  disabled?: boolean;
  /** FR-002 (feature 01): only the policy's enabled statuses are offered. */
  enabledStatuses?: readonly AttendanceDraftStatus[];
  onChange: (status: AttendanceDraftStatus) => void;
}

export function AttendanceStatusToggle({ learnerName, value, disabled, enabledStatuses, onChange }: AttendanceStatusToggleProps) {
  const options = OPTIONS.filter((o) => o.value === 'unmarked' || !enabledStatuses || enabledStatuses.includes(o.value));
  return (
    <ToggleButtonGroup
      exclusive
      value={value}
      disabled={disabled}
      aria-label={`Attendance for ${learnerName}`}
      onChange={(_event, next: AttendanceDraftStatus | null) => {
        // Re-pressing keeps the mark; clearing requires the explicit Not marked control.
        if (next) onChange(next);
      }}
      sx={{ flexWrap: 'wrap', gap: 0.5 }}
    >
      {options.map((o) => {
        const ux = ATTENDANCE_STATUS_UX[o.value];
        return (
          <ToggleButton
            key={o.value}
            value={o.value}
            aria-label={`${ux.label}: ${learnerName}`}
            data-attendance-status={o.value}
            sx={(theme) => ({
              minHeight: 48,
              minWidth: 48,
              px: 1.5,
              gap: 0.75,
              textTransform: 'none',
              fontWeight: 600,
              color: theme.palette.text.primary,
              // Separate borders so wrapped buttons stay distinct at 200 percent text.
              '&&': { border: `1px solid ${theme.palette.divider}`, borderRadius: `${theme.shape.borderRadius}px` },
              '&.Mui-selected, &.Mui-selected:hover': {
                color: theme.palette.text.primary,
                borderColor: theme.palette[ux.tone === 'neutral' || ux.tone === 'pending' ? 'info' : ux.tone].dark,
                borderWidth: 2,
                bgcolor: theme.palette.action.selected,
              },
              '&.Mui-focusVisible': { outline: `3px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
            })}
          >
            {o.icon}
            {ux.label}
          </ToggleButton>
        );
      })}
    </ToggleButtonGroup>
  );
}

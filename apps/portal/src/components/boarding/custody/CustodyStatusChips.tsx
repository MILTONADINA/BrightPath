/**
 * Status chips: always text plus icon, never colour alone (WCAG 2.2 AA,
 * BP-GLOBAL-AC-009). An unknown or unrecorded physical state renders
 * "Not recorded" (FR-013); an unknown roll-call status renders "Unmarked".
 */
import Chip from '@mui/material/Chip';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import { msg } from './custody-messages';
import { toDisplayPhysicalState } from '@/lib/api/boarding/occupancy';
import { toRollCallStatus } from '@/lib/api/boarding/roll-calls';

export function PhysicalStateChip({ state }: { state: unknown }) {
  const shown = toDisplayPhysicalState(state);
  if (shown === 'PRESENT') {
    return (
      <Chip
        size="small"
        variant="outlined"
        color="success"
        icon={<CheckCircleOutlineIcon aria-hidden="true" />}
        label={msg('physical.PRESENT')}
      />
    );
  }
  if (shown === 'ABSENT') {
    return (
      <Chip
        size="small"
        variant="outlined"
        color="warning"
        icon={<RemoveCircleOutlineIcon aria-hidden="true" />}
        label={msg('physical.ABSENT')}
      />
    );
  }
  return (
    <Chip
      size="small"
      variant="outlined"
      icon={<HelpOutlineIcon aria-hidden="true" />}
      label={msg('physical.NOT_RECORDED')}
    />
  );
}

export function RollCallStatusChip({ status }: { status: unknown }) {
  const shown = toRollCallStatus(status);
  if (shown === 'PRESENT_OBSERVED') {
    return (
      <Chip
        size="small"
        variant="outlined"
        color="success"
        icon={<CheckCircleOutlineIcon aria-hidden="true" />}
        label={msg('rollCall.status.PRESENT_OBSERVED')}
      />
    );
  }
  if (shown === 'NOT_SEEN') {
    // An observation that the learner was not seen; never a conduct label.
    return (
      <Chip
        size="small"
        variant="outlined"
        icon={<VisibilityOffOutlinedIcon aria-hidden="true" />}
        label={msg('rollCall.status.NOT_SEEN')}
      />
    );
  }
  return (
    <Chip
      size="small"
      variant="outlined"
      icon={<RadioButtonUncheckedIcon aria-hidden="true" />}
      label={msg('rollCall.status.UNMARKED')}
    />
  );
}

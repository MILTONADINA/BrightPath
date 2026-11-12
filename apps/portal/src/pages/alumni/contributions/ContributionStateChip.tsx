/**
 * Lifecycle state chip (feature 44). State is conveyed by text AND an icon,
 * never by colour alone (WCAG 2.2 AA, spec Screen Requirements).
 */
import Chip from '@mui/material/Chip';
import type { ReactElement } from 'react';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import HistoryIcon from '@mui/icons-material/History';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import AccountBalanceOutlinedIcon from '@mui/icons-material/AccountBalanceOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { stateLabel } from './contribution-labels';

const STATE_ICONS: Record<string, ReactElement> = {
  OFFERED: <HourglassEmptyIcon fontSize="small" />,
  ACCEPTED: <CheckCircleOutlineIcon fontSize="small" />,
  CUSTODY_CONFIRMED: <Inventory2OutlinedIcon fontSize="small" />,
  CORRECTED: <HistoryIcon fontSize="small" />,
  SCHEDULED: <EventOutlinedIcon fontSize="small" />,
  COMPLETED_EVIDENCED: <TaskAltIcon fontSize="small" />,
  RECEIVED_SETTLED: <AccountBalanceOutlinedIcon fontSize="small" />,
  ALLOCATED: <AccountTreeOutlinedIcon fontSize="small" />,
  LEGACY_UNVERIFIED: <ReportProblemOutlinedIcon fontSize="small" />,
};

export function ContributionStateChip({ family, state }: { family: string; state: string }) {
  const label = stateLabel(family, state);
  return (
    <Chip
      icon={STATE_ICONS[state] ?? <HelpOutlineIcon fontSize="small" />}
      label={label}
      variant="outlined"
      size="medium"
      data-state={state}
      sx={{
        maxWidth: '100%',
        height: 'auto',
        minHeight: 32,
        '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere', py: 0.5 },
      }}
    />
  );
}

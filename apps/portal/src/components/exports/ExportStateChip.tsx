import Chip from '@mui/material/Chip';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import {
  COHORT_EXPORT_STATE_TONES,
  cohortExportStateLabel,
} from '@/lib/cohort-exports/state-labels';
import type { CohortExportJob } from '@/lib/cohort-exports/types';

/** Status by text plus icon, never colour alone (WCAG 2.2 AA, UX section). */
const ICONS = {
  info: <HourglassEmptyOutlined fontSize="small" />,
  success: <CheckCircleOutlined fontSize="small" />,
  warning: <WarningAmberOutlined fontSize="small" />,
  error: <ErrorOutline fontSize="small" />,
  default: <RemoveCircleOutline fontSize="small" />,
} as const;

export function ExportStateChip({ job }: { job: Pick<CohortExportJob, 'state'> }) {
  const tone = COHORT_EXPORT_STATE_TONES[job.state];
  return (
    <Chip
      icon={ICONS[tone]}
      label={cohortExportStateLabel(job)}
      color={tone}
      variant="outlined"
      size="small"
      data-testid="export-state-chip"
    />
  );
}

export default ExportStateChip;

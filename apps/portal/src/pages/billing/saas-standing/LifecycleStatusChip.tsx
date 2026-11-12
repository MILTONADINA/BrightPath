import Chip from '@mui/material/Chip';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import type { StatusTone } from '@/lib/api/saas-lifecycle';

const ICONS: Record<StatusTone, JSX.Element> = {
  success: <CheckCircleOutlined aria-hidden="true" />,
  warning: <WarningAmberOutlined aria-hidden="true" />,
  error: <ErrorOutline aria-hidden="true" />,
  info: <InfoOutlined aria-hidden="true" />,
  default: <RemoveCircleOutline aria-hidden="true" />,
};

interface LifecycleStatusChipProps {
  label: string;
  tone: StatusTone;
  /** Prefix read by screen readers, e.g. "Subscription status". */
  context?: string;
}

/**
 * Status chip that always carries text plus an icon; colour is only a
 * secondary cue (WCAG 2.2 AA 1.4.1, feature 93 Screen Requirements).
 */
export function LifecycleStatusChip({ label, tone, context }: LifecycleStatusChipProps) {
  return (
    <Chip
      icon={ICONS[tone]}
      label={label}
      color={tone}
      variant="outlined"
      size="small"
      aria-label={context ? `${context}: ${label}` : label}
      sx={{ fontWeight: 600, maxWidth: '100%' }}
    />
  );
}

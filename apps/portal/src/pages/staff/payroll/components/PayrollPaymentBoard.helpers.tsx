import type { ReactElement } from 'react';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import HourglassEmpty from '@mui/icons-material/HourglassEmpty';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import ThumbUpOutlined from '@mui/icons-material/ThumbUpOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import { type PayrollCopyKey } from '../payrollCopy';
import type { ChipColor } from './PayrollPaymentBoard';

export const STATE_VIEW: Record<string, { icon: ReactElement; color: ChipColor }> = {
  INSTRUCTED: { icon: <SendOutlined fontSize="small" />, color: 'default' },
  ACCEPTED: { icon: <ThumbUpOutlined fontSize="small" />, color: 'info' },
  SETTLED: { icon: <CheckCircleOutlined fontSize="small" />, color: 'success' },
  RETURNED: { icon: <UndoOutlined fontSize="small" />, color: 'warning' },
  INDETERMINATE: { icon: <HourglassEmpty fontSize="small" />, color: 'warning' },
  UNRESOLVED: { icon: <ReportProblemOutlined fontSize="small" />, color: 'error' },
};

export function paymentStateLabelKey(state: string): PayrollCopyKey {
  return state in STATE_VIEW ? (`payroll.state.${state}` as PayrollCopyKey) : 'payroll.state.unknown';
}

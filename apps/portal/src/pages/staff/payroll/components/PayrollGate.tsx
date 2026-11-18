/**
 * Payroll surface gate (feature 29). Deny by default: when the build flag is
 * off the page renders the disabled state and makes no API call. When offline
 * it renders "Payroll needs a connection" (online-only in every profile).
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { usePayrollCopy } from '../payrollCopy';
import { isPayrollPortalEnabled } from '../payrollGate';
import { PayrollOffline } from './PayrollStates';

export function PayrollGate({ children }: { children: ReactNode }) {
  const t = usePayrollCopy();
  const online = useOnlineStatus();
  if (!isPayrollPortalEnabled()) {
    return <Alert severity="info" data-testid="payroll-disabled">{t('payroll.state.disabled')}</Alert>;
  }
  if (!online) return <PayrollOffline />;
  return <>{children}</>;
}

/**
 * Reconcile and aggregate data hooks (feature 29: US-29.5, FR-017, FR-018,
 * FR-028). Online-only like payrollHooks.ts: nothing cached past the screen,
 * nothing persisted, no write queued. The recovery list runs only while the
 * reconcile flag (which implies the portal flag) is on; aggregates only while
 * the portal flag is on. A flag being off makes no API call.
 */
import { useQuery } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { isPayrollPortalEnabled, isPayrollReconcileEnabled } from './payrollGate';
import {
  getPayrollAggregates,
  listRecoveryInstructions,
  PAYROLL_AGGREGATE_PURPOSE,
} from './payrollReconcileApi';

const ONLINE_ONLY = { gcTime: 0, staleTime: 0, retry: false, refetchOnWindowFocus: false } as const;

export function usePayrollRecoveryInstructions(runId: string | undefined) {
  const online = useOnlineStatus();
  const enabled = isPayrollReconcileEnabled() && online && Boolean(runId);
  return useQuery({
    queryKey: ['payroll', 'recovery-instructions', runId ?? null],
    queryFn: () => listRecoveryInstructions(runId as string),
    enabled,
    ...ONLINE_ONLY,
  });
}

export function usePayrollAggregates(runId: string | undefined, active = true) {
  const online = useOnlineStatus();
  const enabled = isPayrollPortalEnabled() && online && Boolean(runId) && active;
  return useQuery({
    queryKey: ['payroll', 'aggregates', runId ?? null, PAYROLL_AGGREGATE_PURPOSE],
    queryFn: () => getPayrollAggregates(runId as string, PAYROLL_AGGREGATE_PURPOSE),
    enabled,
    ...ONLINE_ONLY,
  });
}

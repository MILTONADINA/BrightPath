/**
 * Payroll data hooks (feature 29). Online-only: nothing is cached past the
 * screen (gcTime 0), nothing is persisted and no write is queued. A query runs
 * only while the payroll gate is on AND the browser is online.
 */
import { useCallback, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { isPayrollPortalEnabled } from './payrollGate';
import {
  getPayrollPaymentSummary,
  getPayrollRun,
  getPayslip,
  listOwnPayslips,
  listPayrollRuns,
  type PayrollRunListQuery,
} from './payrollApi';

const ONLINE_ONLY = { gcTime: 0, staleTime: 0, retry: false, refetchOnWindowFocus: false } as const;

function usePayrollReadable(): boolean {
  const online = useOnlineStatus();
  return isPayrollPortalEnabled() && online;
}

export function usePayrollRuns(query: PayrollRunListQuery) {
  const enabled = usePayrollReadable();
  return useQuery({
    queryKey: ['payroll', 'runs', query.cursor ?? null, query.limit ?? null],
    queryFn: () => listPayrollRuns(query),
    enabled,
    ...ONLINE_ONLY,
  });
}

export function usePayrollRun(runId: string | undefined) {
  const enabled = usePayrollReadable() && Boolean(runId);
  return useQuery({
    queryKey: ['payroll', 'run', runId ?? null],
    queryFn: () => getPayrollRun(runId as string),
    enabled,
    ...ONLINE_ONLY,
  });
}

export function usePayrollPaymentSummary(runId: string | undefined, active = true) {
  const enabled = usePayrollReadable() && Boolean(runId) && active;
  return useQuery({
    queryKey: ['payroll', 'payment-summary', runId ?? null],
    queryFn: () => getPayrollPaymentSummary(runId as string),
    enabled,
    ...ONLINE_ONLY,
  });
}

export function useOwnPayslip(payslipId: string | undefined) {
  const enabled = usePayrollReadable() && Boolean(payslipId);
  return useQuery({
    queryKey: ['payroll', 'payslip', payslipId ?? null],
    queryFn: () => getPayslip(payslipId as string),
    enabled,
    ...ONLINE_ONLY,
  });
}

export function useOwnPayslips(cursor: string | null) {
  const enabled = usePayrollReadable();
  return useQuery({
    queryKey: ['payroll', 'my-payslips', cursor],
    queryFn: () => listOwnPayslips({ cursor }),
    enabled,
    ...ONLINE_ONLY,
  });
}

/**
 * One intent id per user intent. The id is minted once and reused for every
 * retry of the same action, so a lost response replays instead of repeating
 * the effect. Call `renew()` after the server confirms the effect, or when the
 * request body changes (a reused id with a different body is refused).
 */
export function usePayrollIntent(): { intentId: string; renew: () => void } {
  const ref = useRef<string | null>(null);
  if (ref.current === null) ref.current = crypto.randomUUID();
  const [, setTick] = useState(0);
  const renew = useCallback(() => {
    ref.current = crypto.randomUUID();
    setTick((n) => n + 1);
  }, []);
  return { intentId: ref.current, renew };
}

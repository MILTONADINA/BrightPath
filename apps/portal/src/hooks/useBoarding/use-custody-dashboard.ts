/**
 * Dormitory custody dashboard hooks (US-06.1, FR-001). Reads only; nothing is
 * persisted on the device beyond React Query's in-memory cache.
 */
import { useQuery } from '@tanstack/react-query';
import {
  fetchCustodyDormitories,
  fetchDormitoryCustodyDashboard,
} from '@/lib/api/boarding/custody-dashboard';
import { readErrorKind } from '@/components/boarding/custody/custody-request';

/**
 * Retry a failed read once, and only when it is a transient failure; a denial
 * or a disabled operation is shown at once. The user retries anything else.
 */
export function custodyReadRetry(failureCount: number, error: unknown): boolean {
  return readErrorKind(error) === 'error' && failureCount < 1;
}

export const CUSTODY_READ_RETRY_DELAY_MS = 500;

export function useCustodyDashboard(dormitoryId: string | undefined) {
  return useQuery({
    queryKey: ['boarding-custody', 'dashboard', dormitoryId],
    queryFn: () => fetchDormitoryCustodyDashboard(dormitoryId as string),
    enabled: Boolean(dormitoryId),
    networkMode: 'always',
    retry: custodyReadRetry,
    retryDelay: CUSTODY_READ_RETRY_DELAY_MS,
  });
}

export function useCustodyDormitories(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['boarding-custody', 'dormitories'],
    queryFn: fetchCustodyDormitories,
    networkMode: 'always',
    retry: custodyReadRetry,
    retryDelay: CUSTODY_READ_RETRY_DELAY_MS,
    staleTime: 60_000,
  });
}
